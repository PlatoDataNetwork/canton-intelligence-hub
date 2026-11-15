/* Scheduled Canton Signal Feed sync: rotates registry website scans and pulls
   daily public GitHub activity for every connected account into feed_items. */
import sources from "./feed-sources.json";
import { scanCantonFeed, type FeedProject } from "./feed.server";

type GhOwner = { login: string; projectIds: string[] };
type Row = { id: string; url: string; title: string; description: string; host: string; source_type: string; project_ids: string[]; published_at: string | null; meta: Record<string, unknown> };
type State = { webCursor?: number; ghSynced?: Record<string, string>; lockUntil?: number; lastRun?: string };

export const GITHUB_OWNERS_PER_RUN = 25;
export const RUN_BUDGET_MS = 40_000;
export const GITHUB_RESYNC_MS = 20 * 3600_000;
const PROJECTS = (sources as { projects: FeedProject[] }).projects;
const OWNERS = (sources as { github: GhOwner[] }).github;

export function hashId(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return "f" + (h >>> 0).toString(36);
}

/** Owners due for their once-a-day sync, oldest first. */
export function dueOwners(owners: GhOwner[], synced: Record<string, string>, now: number, limit = GITHUB_OWNERS_PER_RUN) {
  return owners
    .filter((o) => !synced[o.login] || now - Date.parse(synced[o.login]!) >= GITHUB_RESYNC_MS)
    .sort((a, b) => (Date.parse(synced[a.login] ?? "") || 0) - (Date.parse(synced[b.login] ?? "") || 0))
    .slice(0, limit);
}

type GhEvent = { id: string; type: string; created_at: string; repo: { name: string }; payload: any };
export function eventToRow(e: GhEvent, owner: GhOwner): Row | null {
  const repo = e.repo?.name; if (!repo) return null;
  const base = { host: "github.com", source_type: "github", project_ids: owner.projectIds, published_at: e.created_at, meta: { repo, event: e.type, login: owner.login } };
  const p = e.payload || {};
  if (e.type === "PushEvent") {
    const commits: { message: string }[] = p.commits || [];
    const n = p.size ?? commits.length;
    if (!n) return null;
    const branch = String(p.ref || "").replace("refs/heads/", "");
    return { ...base, id: hashId("gh:" + e.id), url: `https://github.com/${repo}/commits/${branch}`, title: `${repo}: ${n} commit${n === 1 ? "" : "s"} pushed to ${branch}`, description: commits.map((c) => c.message.split("\n")[0]).slice(0, 5).join(" · ") };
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

async function ghFetch(path: string, anonymous = false) {
  const lov = process.env["LOVABLE_API_KEY"], gh = process.env["GITHUB_API_KEY"];
  if (!anonymous && (!lov || !gh)) throw new Error("GitHub connection is not configured");
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signal-feed" };
  if (!anonymous) { headers["Authorization"] = `Bearer ${lov}`; headers["X-Connection-Api-Key"] = gh!; }
  return fetch(`${anonymous ? "https://api.github.com/" : "https://connector-gateway.lovable.dev/github/"}${path}`, { headers, signal: AbortSignal.timeout(15_000) });
}

/** Organisation activity lives under /orgs/{org}/events; personal accounts under /users. */
async function githubEvents(login: string): Promise<GhEvent[] | null> {
  const name = encodeURIComponent(login);
  for (const path of [`orgs/${name}/events?per_page=100`, `users/${name}/events/public?per_page=100`]) {
    let res = await ghFetch(path);
    // Orgs with OAuth App restrictions still publish this data anonymously.
    if (res.status === 403) res = await ghFetch(path, true);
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
  await db.from("feed_sync_state").upsert({ key: "main", value: { ...state, lockUntil: now + 10 * 60_000 } as never, updated_at: new Date().toISOString() });

  const save = () => db.from("feed_sync_state").upsert({ key: "main", value: { ...state, lockUntil: now + 10 * 60_000, lastRun: new Date().toISOString() } as never, updated_at: new Date().toISOString() });
  const report = { web: 0, github: 0, owners: 0, muse: 0, errors: 0 };
  try {
    // 0. Muse briefings, stored verbatim (never rewritten).
    try { const { syncMuse } = await import("./muse-sync.server"); report.muse = await syncMuse(db, hashId); }
    catch (e) { console.error("Muse sync failed", (e as Error).message); report.errors++; }

    // 1. Registry websites + Canton Network news, one rotating batch per run.
    const web = await scanCantonFeed(PROJECTS, state.webCursor ?? 0);
    const webRows: Row[] = web.items.map((i) => ({ id: hashId(i.url.split("#")[0]!.split("?")[0]!.replace(/\/$/, "").toLowerCase()), url: i.url, title: i.title, description: i.description, host: i.host, source_type: i.kind === "news" ? "news" : "web", project_ids: i.projectIds, published_at: Date.parse(i.age) ? new Date(i.age).toISOString() : null, meta: { favicon: i.favicon } }));
    if (webRows.length) { const { error } = await db.from("feed_items").upsert(webRows as never, { onConflict: "id" }); if (error) throw error; }
    report.web = webRows.length; report.errors += web.meta.failed;
    state.webCursor = web.meta.nextCursor;
    await save(); // keep rotation moving even if the run is cut short later

    // 2. GitHub contributions: each connected account once per day.
    const synced = { ...(state.ghSynced ?? {}) };
    state.ghSynced = synced;
    for (const owner of dueOwners(OWNERS, synced, now)) {
      if (Date.now() - now > RUN_BUDGET_MS) break; // finish cleanly before the worker is stopped
      const events = await githubEvents(owner.login);
      if (events === null) { report.errors++; continue; }
      const rows = events.map((e) => eventToRow(e, owner)).filter((r): r is Row => !!r && !!r.url && !!r.title);
      if (rows.length) { const { error } = await db.from("feed_items").upsert(rows as never, { onConflict: "id" }); if (error) throw error; }
      synced[owner.login] = new Date().toISOString(); report.github += rows.length; report.owners++;
      await save();
    }
    state.ghSynced = synced;
  } finally {
    state.lockUntil = 0; state.lastRun = new Date().toISOString();
    await db.from("feed_sync_state").upsert({ key: "main", value: state as never, updated_at: new Date().toISOString() });
  }
  return report;
}
