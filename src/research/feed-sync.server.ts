/* Scheduled Canton Signal Feed sync: rotates registry website scans into feed_items (hidden until their article
   is complete) and collects GitHub activity and Muse briefings into the waiting list. It never makes a GitHub or
   Muse signal visible itself: only the quarter-hour publishing step (signal-publish.server.ts) does. */
import sources from "./feed-sources.json";
import { scanCantonFeed, type FeedProject } from "./feed.server";
import { githubOwners, githubPool, isCantonRepo } from "./github-policy";
import { GITHUB_MAX_AGE_MS, enqueueSignals, githubRank, isAutomated, type Waiting } from "./signal-queue.server";

type GhOwner = { login: string; projectIds: string[] };
type Row = { id: string; url: string; title: string; description: string; host: string; source_type: string; project_ids: string[]; published_at: string | null; meta: Record<string, unknown> };
type State = { webCursor?: number; ghSynced?: Record<string, string>; lockUntil?: number; lastRun?: string; phase?: "web" | "github"; rssAt?: number };

export const GITHUB_OWNERS_PER_RUN = 40;
export const GITHUB_RESYNC_MS = 55 * 60_000;
/** The scheduler stops waiting about 4.5s after it fires, so a run has to finish inside that. */
export const RUN_BUDGET_MS = 3500;
/** A run that dies mid-flight must not block the next one for ten minutes. */
export const RUN_LOCK_MS = 90_000;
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
/** Time kept at the end of a run for the waiting-list reads and its one write. */
export const QUEUE_SAVE_MS = 900;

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

async function ghFetch(path: string, anonymous = false, timeoutMs = 15_000) {
  const lov = process.env["LOVABLE_API_KEY"], gh = process.env["GITHUB_API_KEY"];
  if (!anonymous && (!lov || !gh)) throw new Error("GitHub connection is not configured");
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signal-feed" };
  if (!anonymous && gh) { headers["Authorization"] = `Bearer ${lov}`; headers["X-Connection-Api-Key"] = gh; }
  return fetch(`${anonymous ? "https://api.github.com/" : "https://connector-gateway.lovable.dev/github/"}${path}`, { headers, signal: AbortSignal.timeout(timeoutMs) });
}

/** Organisation activity lives under /orgs/{org}/events; personal accounts under /users. */
export async function githubEvents(login: string, timeoutMs = 15_000): Promise<GhEvent[] | null> {
  const name = encodeURIComponent(login);
  for (const path of [`orgs/${name}/events?per_page=100`, `users/${name}/events/public?per_page=100`]) {
    let res = await ghFetch(path, false, timeoutMs);
    if (res.status === 404) continue;
    if (!res.ok) { console.error(`GitHub events ${login} [${res.status}]: ${(await res.text()).slice(0, 160)}`); return null; }
    return res.json();
  }
  return [];
}

export async function runFeedSync() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "main").maybeSingle();
  const state = ((st?.value as State) ?? {}) as State;
  const now = Date.now();
  if ((state.lockUntil ?? 0) > now) return { skipped: "another sync is running" };
  await db.from("feed_sync_state").upsert({ key: "main", value: { ...state, lockUntil: now + RUN_LOCK_MS } as never, updated_at: new Date().toISOString() });

  const report = { rss: 0, web: 0, github: 0, owners: 0, muse: 0, errors: 0 };
  const started = Date.now();
  const left = () => RUN_BUDGET_MS - (Date.now() - started);
  try {
    // 0a. CantonNews.org + canton.network articles, hourly, only new ones.
    if (now - (state.rssAt ?? 0) > 3_600_000) {
      try { const { syncRss } = await import("./rss-sync.server"); report.rss = await syncRss(db, hashId, Math.max(800, Math.min(2500, left() - 500))); state.rssAt = now; }
      catch (e) { console.error("RSS sync failed", (e as Error).message); report.errors++; }
    }
    // 0. Muse briefings, stored verbatim (never rewritten) — only what is new or changed.
    try { const { syncMuse } = await import("./muse-sync.server"); report.muse = await syncMuse(db, hashId, Math.max(500, Math.min(15_000, left()))); }
    catch (e) { console.error("Muse sync failed", (e as Error).message); report.errors++; }

    // The two slow phases alternate: one run scans registry websites, the next pulls
    // GitHub activity, so no single run needs more time than the scheduler will wait.
    const phase: "web" | "github" = state.phase === "web" ? "github" : "web";
    if (phase === "web") {
      // 1. Registry websites + Canton Network news, one rotating batch per run.
      if (left() > 500) {
        const web = await scanCantonFeed(PROJECTS, state.webCursor ?? 0, { batchSize: WEB_BATCH, budgetMs: Math.max(400, left() - 200) });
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
      // Accounts are fetched in parallel so every account refreshes about hourly.
      const due = left() > QUEUE_SAVE_MS + 600 ? dueOwners(OWNERS, synced, now, GITHUB_OWNERS_PER_RUN) : [];
      // Every request ends by the same moment, however late in the run it starts, so the waiting list is always saved in time.
      const readsEnd = started + RUN_BUDGET_MS - QUEUE_SAVE_MS;
      const results = await githubPool(due, async (owner) => {
        try { return { owner, events: await githubEvents(owner.login, Math.max(250, Math.min(1800, readsEnd - Date.now()))) }; } catch { return { owner, events: null }; }
      }, readsEnd);
      const found: Waiting[] = [];
      for (const { owner, events } of results) {
        if (events === null) { report.errors++; continue; }
        found.push(...events.map((e) => githubWaiting(e, owner, now)).filter((w): w is Waiting => !!w));
        synced[owner.login] = new Date().toISOString(); report.owners++;
      }
      // Collected activity waits for the publishing step; nothing is written to feed_items here. The accounts count
      // as read only once their activity is safely on the list, so a failed save is collected again next time.
      report.github = await enqueueSignals(db, found, now);
      state.ghSynced = synced;
    }
    state.phase = phase;
  } finally {
    state.lockUntil = 0; state.lastRun = new Date().toISOString();
    await db.from("feed_sync_state").upsert({ key: "main", value: state as never, updated_at: new Date().toISOString() });
  }
  return report;
}
