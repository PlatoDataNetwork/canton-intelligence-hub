// Daily GitHub refresh for every account linked from the Project Registry and the
// Developers directory. Scheduled small batches pull accounts
// through the GitHub connection and stores each result in github_owner_snapshots, so
// every account is refreshed at least once a day. The live github-owner route reads
// through the same table, keeping overlays and the directory under 24h old.
import repoNames from "./github-repos.json";
import { DAILY_GITHUB_MS, GITHUB_JOB_BUDGET_MS, githubOwners, githubPool, isCantonRepo, selectGithubDue } from "./github-policy";
import { readGithubAccounts } from "./github-inventory.server";

export const OWNER_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** Six accounts per minute, covering verified contributors as well as company owners daily. */
const BATCH_SIZE = 6;
/** A snapshot younger than this is served from the database instead of refetching. */
export const FRESH_MS = DAILY_GITHUB_MS;

type GhRepo = {
  name: string; full_name: string; html_url: string; description: string | null;
  language: string | null; stargazers_count: number; forks_count: number;
  open_issues_count: number; pushed_at: string; fork: boolean; archived: boolean;
  topics?: string[]; license?: { spdx_id?: string } | null;
};

export type OwnerPayload = {
  login: string; name: unknown; avatar: unknown; url: unknown; bio: unknown;
  blog: unknown; location: unknown; followers: unknown; public_repos: unknown;
  created: unknown; type: unknown; stars: number; forks: number; open_issues: number;
  languages: [string, number][]; repos: unknown[]; fetched: string;
};

export async function gh(path: string, deadline = Infinity): Promise<Response> {
  const lov = process.env["LOVABLE_API_KEY"], key = process.env["GITHUB_API_KEY"];
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signals" };
  const viaGateway = !!(lov && key);
  if (viaGateway && key) { headers["Authorization"] = `Bearer ${lov}`; headers["X-Connection-Api-Key"] = key; }
  const timeout = Math.min(12_000, deadline - Date.now() - 250);
  if (timeout <= 0) throw new Error("GitHub refresh deadline reached");
  const r = await fetch(`${viaGateway ? "https://connector-gateway.lovable.dev/github/" : "https://api.github.com/"}${path}`, { headers, signal: AbortSignal.timeout(Math.ceil(timeout)) });
  if (!r.ok) console.error(`GitHub ${path} [${r.status}]: ${(await r.clone().text()).slice(0, 300)}`);
  return r;
}

/** Live profile + every public repository; large scheduled inventories resume across runs. */
export async function fetchOwner(login: string, deadline = Infinity): Promise<OwnerPayload | null> {
  const scheduled = Number.isFinite(deadline);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const progressKey = `github-owner-progress:${login.toLowerCase()}`;
  const saved = scheduled ? await supabaseAdmin.from("feed_sync_state").select("value, updated_at").eq("key", progressKey).maybeSingle() : null;
  const progress = saved?.data && Date.now() - Date.parse(saved.data.updated_at) < 86_400_000
    ? saved.data.value as unknown as { prof?: Record<string, unknown>; repos?: GhRepo[]; page?: number } : null;
  let prof = progress?.prof;
  if (!prof) {
    const p = await gh(`users/${login}`, deadline);
    if (!p.ok) return null;
    prof = await p.json() as Record<string, unknown>;
  }
  const base = prof["type"] === "Organization" ? `orgs/${login}/repos` : `users/${login}/repos`;
  const repos: GhRepo[] = progress?.repos ?? [];
  for (let page = progress?.page ?? 1; ; page++) {
    // Continue large inventories next run rather than labelling a truncated list fresh.
    if (scheduled && Date.now() > deadline - 800) {
      const { error } = await supabaseAdmin.from("feed_sync_state").upsert({ key: progressKey, value: { prof, repos, page } as never, updated_at: new Date().toISOString() });
      if (error) throw error;
      return null;
    }
    const r = await gh(`${base}?per_page=100&page=${page}&sort=full_name&type=all`, deadline);
    if (!r.ok) return null;
    const batch = await r.json() as GhRepo[];
    repos.push(...batch);
    if (batch.length < 100) break;
    if (scheduled) {
      const { error } = await supabaseAdmin.from("feed_sync_state").upsert({ key: progressKey, value: { prof, repos, page: page + 1 } as never, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
  }
  if (scheduled) await supabaseAdmin.from("feed_sync_state").delete().eq("key", progressKey);
  return {
    login: prof["login"] as string, name: prof["name"], avatar: prof["avatar_url"], url: prof["html_url"], bio: prof["description"] ?? prof["bio"],
    blog: prof["blog"], location: prof["location"], followers: prof["followers"], public_repos: prof["public_repos"], created: prof["created_at"], type: prof["type"],
    stars: repos.reduce((s, r) => s + r.stargazers_count, 0), forks: repos.reduce((s, r) => s + r.forks_count, 0),
    open_issues: repos.reduce((s, r) => s + r.open_issues_count, 0),
    languages: Object.entries(repos.reduce<Record<string, number>>((m, r) => { if (r.language) m[r.language] = (m[r.language] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8),
    repos: repos.map((r) => ({ n: r.name, u: r.html_url, d: (r.description ?? "").slice(0, 200), l: r.language, s: r.stargazers_count, f: r.forks_count, i: r.open_issues_count, p: r.pushed_at ?? "", fork: r.fork, archived: r.archived, t: (r.topics ?? []).slice(0, 4) })),
    fetched: new Date().toISOString(),
  };
}

export async function readSnapshot(login: string): Promise<{ payload: OwnerPayload; fetchedAt: string } | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("github_owner_snapshots").select("payload, fetched_at").eq("login", login.toLowerCase()).maybeSingle();
  return data ? { payload: data.payload as OwnerPayload, fetchedAt: data.fetched_at } : null;
}

export async function writeSnapshot(login: string, payload: OwnerPayload): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("github_owner_snapshots").upsert({ login: login.toLowerCase(), payload: payload as unknown as NonNullable<import("@/integrations/supabase/types").Json>, fetched_at: new Date().toISOString() });
  if (error) throw error;
}

async function attempts(kind: string): Promise<Record<string, string>> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("feed_sync_state").select("value").eq("key", `github-attempts:${kind}`).maybeSingle();
  if (error) throw error;
  return (data?.value ?? {}) as Record<string, string>;
}

async function saveAttempts(kind: string, value: Record<string, string>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("feed_sync_state").upsert({ key: `github-attempts:${kind}`, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Accounts due for a refresh, oldest first, never-refreshed accounts first of all. */
async function dueAccounts(limit: number, attempted: Record<string, string> = {}): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const fresh: Record<string, string> = {};
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabaseAdmin.from("github_owner_snapshots").select("login, fetched_at").order("login").range(offset, offset + 999);
    if (error) throw error;
    for (const row of data ?? []) fresh[row.login] = row.fetched_at;
    if (!data || data.length < 1000) break;
  }
  return selectGithubDue((await readGithubAccounts()).map((o) => o.login).filter((login) => OWNER_LOGIN.test(login)), fresh, attempted, Date.now(), FRESH_MS, limit);
}

/** Hourly entry point: refreshes the oldest batch of accounts. */
export async function runGithubSync(deadline = Date.now() + GITHUB_JOB_BUDGET_MS): Promise<{ refreshed: string[]; failed: string[]; remaining: number }> {
  const tried = await attempts("accounts");
  const batch = await dueAccounts(BATCH_SIZE, tried);
  const results = await githubPool(batch, async (login) => {
    try {
      const payload = await fetchOwner(login, deadline - 300);
      if (!payload) return { login, ok: false };
      await writeSnapshot(login, payload);
      return { login, ok: true };
    } catch (error) { console.error(`GitHub account ${login}:`, String(error)); return { login, ok: false }; }
  }, deadline - 300);
  const refreshed = results.filter((r) => r.ok).map((r) => r.login);
  const failed = results.filter((r) => !r.ok).map((r) => r.login);
  for (const r of results) tried[r.login] = new Date().toISOString();
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: pending } = await db.from("feed_sync_state").select("key").in("key", batch.map((login) => `github-owner-progress:${login}`));
  for (const row of pending ?? []) delete tried[row.key.replace("github-owner-progress:", "")];
  await saveAttempts("accounts", tried);
  const remaining = (await dueAccounts(100_000)).length;
  console.log(`GitHub sync: refreshed ${refreshed.length}, failed ${failed.length}, ${remaining} still due`);
  return { refreshed, failed, remaining };
}

/** Six tracked repositories per five-minute run. */
const REPO_BATCH = 6;
const REPO_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

/** One repository's live stats plus every contributor (login + commit count). */
export async function fetchRepo(fullName: string, deadline = Infinity): Promise<Record<string, unknown> | null> {
  const scheduled = Number.isFinite(deadline);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const key = `github-repo-progress:${fullName.toLowerCase()}`;
  const saved = scheduled ? await db.from("feed_sync_state").select("value, updated_at").eq("key", key).maybeSingle() : null;
  const progress = saved?.data && Date.now() - Date.parse(saved.data.updated_at) < 86_400_000
    ? saved.data.value as unknown as { repo?: GhRepo; contributors?: { login: string; c: number; avatar: string }[]; page?: number } : null;
  let repo = progress?.repo;
  if (!repo) {
    const r = await gh(`repos/${fullName}`, deadline);
    if (!r.ok) return null;
    repo = await r.json() as GhRepo;
  }
  const contributors = progress?.contributors ?? [];
  for (let page = progress?.page ?? 1; ; page++) {
    if (scheduled && Date.now() > deadline - 800) {
      const { error } = await db.from("feed_sync_state").upsert({ key, value: { repo, contributors, page } as never, updated_at: new Date().toISOString() });
      if (error) throw error;
      return null;
    }
    const c = await gh(`repos/${fullName}/contributors?per_page=100&page=${page}`, deadline);
    if (c.status === 204) break;
    if (!c.ok) return null;
    const batch = await c.json() as { login?: string; contributions: number; avatar_url?: string }[];
    for (const x of batch) if (x.login) contributors.push({ login: x.login, c: x.contributions, avatar: x.avatar_url ?? "" });
    if (batch.length < 100) break;
    if (scheduled) {
      const { error } = await db.from("feed_sync_state").upsert({ key, value: { repo, contributors, page: page + 1 } as never, updated_at: new Date().toISOString() });
      if (error) throw error;
    }
  }
  if (scheduled) await db.from("feed_sync_state").delete().eq("key", key);
  return {
    full_name: repo.full_name, url: repo.html_url, description: repo.description, language: repo.language,
    stars: repo.stargazers_count, forks: repo.forks_count, open_issues: repo.open_issues_count,
    pushed: repo.pushed_at, archived: repo.archived, topics: repo.topics ?? [], contributors,
    fetched: new Date().toISOString(),
  };
}

async function dueRepos(limit: number, attempted: Record<string, string> = {}): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("github_repo_snapshots").select("full_name, fetched_at");
  const fresh = Object.fromEntries((data ?? []).map((r) => [r.full_name, r.fetched_at]));
  return selectGithubDue((repoNames as string[]).filter((n) => REPO_NAME.test(n)), fresh, attempted, Date.now(), FRESH_MS, limit);
}

/** Hourly entry point for repositories: refreshes the oldest batch of developer repos. */
export async function runRepoSync(deadline = Date.now() + GITHUB_JOB_BUDGET_MS): Promise<{ refreshed: number; failed: number; remaining: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const tried = await attempts("repos");
  const batch = await dueRepos(REPO_BATCH, tried);
  const { hashId } = await import("./feed-sync.server");
  const owners = new Map(githubOwners().map((o) => [o.login.toLowerCase(), o.projectIds]));
  const prev = new Map<string, string>();
  if (batch.length) {
    const { data: old } = await supabaseAdmin.from("github_repo_snapshots").select("full_name, payload").in("full_name", batch.map((n) => n.toLowerCase()));
    for (const r of old ?? []) prev.set(r.full_name, String((r.payload as { pushed?: string }).pushed ?? ""));
  }
  const results = await githubPool(batch, async (n) => {
    try {
      const payload = await fetchRepo(n, deadline - 300);
      if (!payload) return { n, ok: false };
      // New pushes to a tracked Canton repository become Signal Feed signals.
      const pushed = String(payload["pushed"] ?? ""), before = prev.get(n.toLowerCase());
      if (pushed && isCantonRepo(n) && (before === undefined || Date.parse(pushed) > (Date.parse(before) || 0))) {
        const owner = n.split("/")[0]?.toLowerCase() ?? "";
        const { error } = await supabaseAdmin.from("feed_items").upsert({ id: hashId(`ghrepo:${n.toLowerCase()}:${pushed}`), url: `${payload["url"] ?? `https://github.com/${n}`}/commits`, title: `${n}: new commits pushed`, description: String(payload["description"] ?? "").slice(0, 400), host: "github.com", source_type: "github", project_ids: owners.get(owner) ?? [], published_at: pushed, meta: { repo: n, event: "RepoPush", login: owner, via: "repo-sync" } }, { onConflict: "id" });
        if (error) throw error;
      }
      const { error } = await supabaseAdmin.from("github_repo_snapshots").upsert({ full_name: n.toLowerCase(), payload: payload as unknown as NonNullable<import("@/integrations/supabase/types").Json>, fetched_at: new Date().toISOString() });
      if (error) throw error;
      return { n, ok: true };
    } catch (error) { console.error(`GitHub repo ${n}:`, String(error)); return { n, ok: false }; }
  }, deadline - 300);
  for (const r of results) tried[r.n] = new Date().toISOString();
  const { data: pending } = await supabaseAdmin.from("feed_sync_state").select("key").in("key", batch.map((n) => `github-repo-progress:${n.toLowerCase()}`));
  for (const row of pending ?? []) delete tried[row.key.replace("github-repo-progress:", "")];
  await saveAttempts("repos", tried);
  const refreshed = results.filter((r) => r.ok).length;
  const remaining = (await dueRepos(10_000)).length;
  console.log(`GitHub repo sync: refreshed ${refreshed}, failed ${results.length - refreshed}, ${remaining} still due`);
  return { refreshed, failed: results.length - refreshed, remaining };
}
