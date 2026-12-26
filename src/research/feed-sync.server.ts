/* Scheduled Canton Signal Feed sync: rotates registry website scans into feed_items (hidden until their article
   is complete) and collects GitHub activity and Muse briefings into the waiting list. It never makes a GitHub or
   Muse signal visible itself: only the quarter-hour publishing step (signal-publish.server.ts) does. */
import sources from "./feed-sources.json";
import { scanCantonFeed, type FeedProject } from "./feed.server";
import { githubOwners, githubPool, isCantonRepo } from "./github-policy";
import { GITHUB_MAX_AGE_MS, enqueueSignals, githubRank, isAutomated, type Waiting } from "./signal-queue.server";

type GhOwner = { login: string; projectIds: string[] };
type Row = { id: string; url: string; title: string; description: string; host: string; source_type: string; project_ids: string[]; published_at: string | null; meta: Record<string, unknown> };
/** What the last run did. The run answers the scheduler before it finishes, so this row is the only place it shows.
    `failures` counts GitHub reads that failed, by kind: "timeout", "rate-limit", "network" or the status code. */
export type LastReport = { at: string; phase: "web" | "github" | null; ms: number; rss: number; web: number; github: number; owners: number; muse: number; errors: number; due: number; failures: Record<string, number>; rateLimited: boolean; error?: string };
type State = { webCursor?: number; ghSynced?: Record<string, string>; lockUntil?: number; lastRun?: string; phase?: "web" | "github"; rssAt?: number; lastReport?: LastReport };

export const GITHUB_OWNERS_PER_RUN = 40;
export const GITHUB_RESYNC_MS = 55 * 60_000;
/** The run finishes after the scheduler is answered (runInBackground in the route). The host stops background work
    about 30 seconds later, so the whole run, its last save included, ends inside this. */
export const RUN_BUDGET_MS = 20_000;
/** Longer than a run, so two never overlap; short enough that a run that dies mid-flight blocks no later schedule. */
export const RUN_LOCK_MS = 90_000;
/** One account's activity: both address forms and the body. A healthy read takes about a second and can be 500 KB. */
export const GITHUB_READ_MS = 5_000;
/** The website scan keeps the time it always had; the longer run is for GitHub reads. */
export const WEB_BUDGET_MS = 3_300;
export const WEB_BATCH = 6;
const PROJECTS = (sources as { projects: FeedProject[] }).projects;
const OWNERS = githubOwners();

export function hashId(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return "f" + (h >>> 0).toString(36);
}

/** Owners due for their hourly sync, oldest first. */
export function dueOwners(owners: GhOwner[], synced: Record<string, string>, now: number, limit = GITHUB_OWNERS_PER_RUN) {
  return owners
    .filter((o) => !synced[o.login] || now - Date.parse(synced[o.login] ?? "") >= GITHUB_RESYNC_MS)
    .sort((a, b) => (Date.parse(synced[a.login] ?? "") || 0) - (Date.parse(synced[b.login] ?? "") || 0))
    .slice(0, limit);
}

type GhEvent = { id: string; type: string; created_at: string; actor?: { login?: string }; repo: { name: string }; payload: any };
/** Time kept at the end of a run for the waiting-list reads and writes and the state save; reads never use it. */
export const QUEUE_SAVE_MS = 4_000;

/** A GitHub event as a waiting signal, or null when it is not one: another kind of event, a repository unrelated to
    Canton, a bot or an automated dependency update, or activity older than 24 hours. */
export function githubWaiting(e: GhEvent, owner: GhOwner, now = Date.now()): Waiting | null {
  const rank = githubRank(e);
  if (rank === null || isAutomated(e) || !(now - Date.parse(e.created_at) <= GITHUB_MAX_AGE_MS)) return null;
  const row = eventToRow(e, owner);
  return row && row.url && row.title ? { kind: "github", rank, at: new Date(e.created_at).toISOString(), repo: e.repo.name.toLowerCase(), row } : null;
}
export function eventToRow(e: GhEvent, owner: GhOwner): Row | null {
  const repo = e.repo?.name; if (!repo || !isCantonRepo(repo)) return null;
  const base = { host: "github.com", source_type: "github", project_ids: owner.projectIds, published_at: e.created_at, meta: { repo, event: e.type, login: owner.login } };
  const p = e.payload || {};
  if (e.type === "PushEvent") {
    const commits: { message: string }[] = p.commits || [];
    const n = p.size ?? commits.length;
    const branch = String(p.ref || "").replace("refs/heads/", "");
    // GitHub's current event payload omits both size and commits; the push is still real.
    const action = n ? `${n} commit${n === 1 ? "" : "s"} pushed` : "new commits pushed";
    return { ...base, id: hashId("gh:" + e.id), url: `https://github.com/${repo}/commits/${encodeURIComponent(branch)}`, title: `${repo}: ${action}${branch ? ` to ${branch}` : ""}`, description: commits.map((c) => c.message.split("\n")[0]).slice(0, 5).join(" · ") };
  }
  if (e.type === "ReleaseEvent" && p.release?.html_url) {
    return { ...base, id: hashId("gh:" + e.id), url: p.release.html_url, title: `${repo} released ${p.release.name || p.release.tag_name}`, description: String(p.release.body || "").replace(/\s+/g, " ").slice(0, 400) };
  }
  if (e.type === "PullRequestEvent" && p.pull_request?.html_url && (p.action === "opened" || (p.action === "closed" && p.pull_request.merged))) {
    const verb = p.action === "opened" ? "opened" : "merged";
    return { ...base, id: hashId("gh:" + e.id), url: p.pull_request.html_url, title: `${repo}: pull request ${verb} — ${p.pull_request.title}`, description: String(p.pull_request.body || "").replace(/\s+/g, " ").slice(0, 400) };
  }
  return null;
}

async function ghFetch(path: string, signal: AbortSignal) {
  const lov = process.env["LOVABLE_API_KEY"], gh = process.env["GITHUB_API_KEY"];
  if (!lov || !gh) throw new Error("GitHub connection is not configured");
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signal-feed", Authorization: `Bearer ${lov}`, "X-Connection-Api-Key": gh };
  return fetch(`https://connector-gateway.lovable.dev/github/${path}`, { headers, signal });
}

export type GithubRead = { events: GhEvent[] } | { fail: string };
export const RATE_LIMIT = "rate-limit";

/** GitHub refuses with 429, or with 403 plus an empty allowance, a wait time or a rate-limit message. */
export function isRateLimit(status: number, headers: Headers, body: string) {
  if (status === 429) return true;
  return status === 403 && (headers.get("x-ratelimit-remaining") === "0" || headers.has("retry-after") || /rate limit/i.test(body));
}

/** One account's public activity, or why it could not be read: "timeout", "rate-limit", "network" or the status code.
    Organisation activity lives under /orgs/{org}/events; personal accounts under /users. One deadline covers both. */
export async function readGithubEvents(login: string, timeoutMs = GITHUB_READ_MS): Promise<GithubRead> {
  const name = encodeURIComponent(login), signal = AbortSignal.timeout(timeoutMs);
  try {
    for (const path of [`orgs/${name}/events?per_page=100`, `users/${name}/events/public?per_page=100`]) {
      const res = await ghFetch(path, signal);
      if (res.status === 404) continue;
      if (!res.ok) {
        const body = (await res.text()).slice(0, 160);
        console.error(`GitHub events ${login} [${res.status}]: ${body}`);
        return { fail: isRateLimit(res.status, res.headers, body) ? RATE_LIMIT : String(res.status) };
      }
      const events = await res.json();
      return Array.isArray(events) ? { events } : { fail: "network" };
    }
    return { events: [] };
  } catch (e) {
    const name = (e as Error)?.name;
    return { fail: signal.aborted || name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
  }
}

export async function runFeedSync(limits: { budgetMs?: number; readMs?: number; reserveMs?: number } = {}) {
  const budgetMs = limits.budgetMs ?? RUN_BUDGET_MS, readMs = limits.readMs ?? GITHUB_READ_MS, reserveMs = limits.reserveMs ?? QUEUE_SAVE_MS;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "main").maybeSingle();
  const state = ((st?.value as State) ?? {}) as State;
  const now = Date.now();
  if ((state.lockUntil ?? 0) > now) return { skipped: "another sync is running" };
  await db.from("feed_sync_state").upsert({ key: "main", value: { ...state, lockUntil: now + RUN_LOCK_MS } as never, updated_at: new Date().toISOString() });

  const report = { rss: 0, web: 0, github: 0, owners: 0, muse: 0, errors: 0 };
  const started = Date.now();
  const left = () => budgetMs - (Date.now() - started);
  const failures: Record<string, number> = {};
  let ran: "web" | "github" | null = null, dueCount = 0, rateLimited = false, failed: string | undefined;
  try {
    // 0a. CantonNews.org + canton.network articles, hourly, only new ones.
    if (now - (state.rssAt ?? 0) > 3_600_000) {
      try { const { syncRss } = await import("./rss-sync.server"); report.rss = await syncRss(db, hashId, Math.max(800, Math.min(2500, left() - 500))); state.rssAt = now; }
      catch (e) { console.error("RSS sync failed", (e as Error).message); report.errors++; }
    }
    // 0. Muse briefings, stored verbatim (never rewritten) — only what is new or changed.
    try { const { syncMuse } = await import("./muse-sync.server"); report.muse = await syncMuse(db, hashId, Math.max(500, Math.min(5_000, left() - reserveMs))); }
    catch (e) { console.error("Muse sync failed", (e as Error).message); report.errors++; }

    // The two slow phases alternate: one run scans registry websites, the next pulls GitHub activity.
    const phase: "web" | "github" = state.phase === "web" ? "github" : "web";
    ran = phase;
    if (phase === "web") {
      // 1. Registry websites + Canton Network news, one rotating batch per run.
      if (left() > 500) {
        const web = await scanCantonFeed(PROJECTS, state.webCursor ?? 0, { batchSize: WEB_BATCH, budgetMs: Math.max(400, Math.min(WEB_BUDGET_MS, left() - 200)) });
        const webRows: Row[] = web.items.map((i) => ({ id: hashId(i.url.split("#")[0]!.split("?")[0]!.replace(/\/$/, "").toLowerCase()), url: i.url, title: i.title, description: i.description, host: i.host, source_type: i.kind === "news" ? "news" : "web", project_ids: i.projectIds, published_at: Date.parse(i.age) ? new Date(i.age).toISOString() : null, meta: { favicon: i.favicon } }));
        // Insert only stories not stored yet: a rescan must never overwrite a finished row, or our headline and its
        // `retitled`/`source_title` meta are lost and the headline is bought again on the next rewrite run.
        if (webRows.length) { const { error } = await db.from("feed_items").upsert(webRows as never, { onConflict: "id", ignoreDuplicates: true }); if (error) throw error; }
        report.web = webRows.length; report.errors += web.meta.failed;
        state.webCursor = web.meta.nextCursor;
      }
    } else {
      // 2. GitHub contributions: each connected account about hourly.
      const synced = { ...(state.ghSynced ?? {}) };
      // Six at once (githubPool), so 40 accounts need about ten seconds when each read takes one.
      const due = left() > reserveMs + 600 ? dueOwners(OWNERS, synced, now, GITHUB_OWNERS_PER_RUN) : [];
      dueCount = due.length;
      // Every read ends by the same moment, however late it starts, so the waiting list is always saved in time.
      const readsEnd = started + budgetMs - reserveMs;
      const results = await githubPool(due, async (owner) => {
        // After a rate limit nothing more is asked: the accounts left stay due and are read on a later run.
        if (rateLimited) return { owner, read: null };
        const read = await readGithubEvents(owner.login, Math.max(250, Math.min(readMs, readsEnd - Date.now())));
        if ("fail" in read && read.fail === RATE_LIMIT) rateLimited = true;
        return { owner, read };
      }, readsEnd);
      const found: Waiting[] = [];
      for (const { owner, read } of results) {
        if (!read) continue;
        if ("fail" in read) { report.errors++; failures[read.fail] = (failures[read.fail] ?? 0) + 1; continue; }
        found.push(...read.events.map((e) => githubWaiting(e, owner, now)).filter((w): w is Waiting => !!w));
        synced[owner.login] = new Date().toISOString(); report.owners++;
      }
      // Collected activity waits for the publishing step; nothing is written to feed_items here. The accounts count
      // as read only once their activity is safely on the list, so a failed save is collected again next time.
      report.github = await enqueueSignals(db, found, now);
      state.ghSynced = synced;
      if (report.errors) console.error(`GitHub events: ${report.errors} of ${due.length} reads failed ${JSON.stringify(failures)}`);
    }
    state.phase = phase;
  } catch (e) {
    failed = (e instanceof Error ? e.message : String(e)).slice(0, 200);
    throw e;
  } finally {
    state.lockUntil = 0; state.lastRun = new Date().toISOString();
    state.lastReport = { at: state.lastRun, phase: ran, ms: Date.now() - started, ...report, due: dueCount, failures, rateLimited, ...(failed ? { error: failed } : {}) };
    await db.from("feed_sync_state").upsert({ key: "main", value: state as never, updated_at: new Date().toISOString() });
  }
  return report;
}
