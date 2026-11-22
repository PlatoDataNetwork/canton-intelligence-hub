// Daily GitHub refresh for every account linked from the Project Registry and the
// Developers directory. An hourly scheduled route pulls a rotating batch of accounts
// through the GitHub connection and stores each result in github_owner_snapshots, so
// every account is refreshed at least once a day. The live github-owner route reads
// through the same table, keeping overlays and the directory under 24h old.
import accounts from "./github-accounts.json";
import repoNames from "./github-repos.json";

export const OWNER_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** Accounts refreshed per hourly run: 313 accounts / 24 runs ≈ 14 covers all daily. */
const BATCH_SIZE = 14;
/** A snapshot younger than this is served from the database instead of refetching. */
export const FRESH_MS = 23 * 60 * 60_000;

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

async function gh(path: string): Promise<Response> {
  const lov = process.env["LOVABLE_API_KEY"], key = process.env["GITHUB_API_KEY"];
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signals" };
  const viaGateway = !!(lov && key);
  if (viaGateway) { headers["Authorization"] = `Bearer ${lov}`; headers["X-Connection-Api-Key"] = key!; }
  let r = await fetch(`${viaGateway ? "https://connector-gateway.lovable.dev/github/" : "https://api.github.com/"}${path}`, { headers, signal: AbortSignal.timeout(12_000) });
  if (viaGateway && r.status === 403) r = await fetch(`https://api.github.com/${path}`, { headers: { Accept: headers["Accept"]!, "User-Agent": "canton-signals" }, signal: AbortSignal.timeout(12_000) });
  return r;
}

/** Live profile + every public repo (up to 500) for one GitHub account. */
export async function fetchOwner(login: string): Promise<OwnerPayload | null> {
  const p = await gh(`users/${login}`);
  if (!p.ok) return null;
  const prof = await p.json() as Record<string, unknown>;
  const base = prof["type"] === "Organization" ? `orgs/${login}/repos` : `users/${login}/repos`;
  const repos: GhRepo[] = [];
  for (let page = 1; page <= 5; page++) {
    const r = await gh(`${base}?per_page=100&page=${page}&sort=pushed`);
    if (!r.ok) break;
    const batch = await r.json() as GhRepo[];
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return {
    login: prof["login"] as string, name: prof["name"], avatar: prof["avatar_url"], url: prof["html_url"], bio: prof["description"] ?? prof["bio"],
    blog: prof["blog"], location: prof["location"], followers: prof["followers"], public_repos: prof["public_repos"], created: prof["created_at"], type: prof["type"],
    stars: repos.reduce((s, r) => s + r.stargazers_count, 0), forks: repos.reduce((s, r) => s + r.forks_count, 0),
    open_issues: repos.reduce((s, r) => s + r.open_issues_count, 0),
    languages: Object.entries(repos.reduce<Record<string, number>>((m, r) => { if (r.language) m[r.language] = (m[r.language] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8),
    repos: repos.map((r) => ({ n: r.name, u: r.html_url, d: (r.description ?? "").slice(0, 200), l: r.language, s: r.stargazers_count, f: r.forks_count, i: r.open_issues_count, p: (r.pushed_at ?? "").slice(0, 10), fork: r.fork, archived: r.archived, t: (r.topics ?? []).slice(0, 4) })),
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
  await supabaseAdmin.from("github_owner_snapshots").upsert({ login: login.toLowerCase(), payload: payload as unknown as import("@/integrations/supabase/types").Json, fetched_at: new Date().toISOString() });
}

/** Accounts due for a refresh, oldest first, never-refreshed accounts first of all. */
async function dueAccounts(limit: number): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("github_owner_snapshots").select("login, fetched_at");
  const fresh = new Map((data ?? []).map((r) => [r.login, Date.parse(r.fetched_at)]));
  const now = Date.now();
  return (accounts as string[])
    .filter((login) => OWNER_LOGIN.test(login))
    .map((login) => ({ login, at: fresh.get(login.toLowerCase()) ?? 0 }))
    .filter((a) => now - a.at >= FRESH_MS)
    .sort((a, b) => a.at - b.at)
    .slice(0, limit)
    .map((a) => a.login);
}

/** Hourly entry point: refreshes the oldest batch of accounts. */
export async function runGithubSync(): Promise<{ refreshed: string[]; failed: string[]; remaining: number }> {
  const batch = await dueAccounts(BATCH_SIZE);
  const results = await Promise.all(batch.map(async (login) => {
    try {
      const payload = await fetchOwner(login);
      if (!payload) return { login, ok: false };
      await writeSnapshot(login, payload);
      return { login, ok: true };
    } catch { return { login, ok: false }; }
  }));
  const refreshed = results.filter((r) => r.ok).map((r) => r.login);
  const failed = results.filter((r) => !r.ok).map((r) => r.login);
  const remaining = (await dueAccounts(1_000)).length;
  console.log(`GitHub sync: refreshed ${refreshed.length}, failed ${failed.length}, ${remaining} still due`);
  return { refreshed, failed, remaining };
}

/** Repositories refreshed per hourly run: 721 repos / 24 runs ≈ 31, with headroom. */
const REPO_BATCH = 36;
const REPO_NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

/** One repository's live stats plus every contributor (login + commit count). */
export async function fetchRepo(fullName: string): Promise<Record<string, unknown> | null> {
  const r = await gh(`repos/${fullName}`);
  if (!r.ok) return null;
  const repo = await r.json() as GhRepo & { subscribers_count?: number; default_branch?: string };
  const contributors: { login: string; c: number; avatar: string }[] = [];
  for (let page = 1; page <= 5; page++) {
    const c = await gh(`repos/${fullName}/contributors?per_page=100&page=${page}`);
    if (!c.ok || c.status === 204) break;
    const batch = await c.json() as { login?: string; contributions: number; avatar_url?: string }[];
    for (const x of batch) if (x.login) contributors.push({ login: x.login, c: x.contributions, avatar: x.avatar_url ?? "" });
    if (batch.length < 100) break;
  }
  return {
    full_name: repo.full_name, url: repo.html_url, description: repo.description, language: repo.language,
    stars: repo.stargazers_count, forks: repo.forks_count, open_issues: repo.open_issues_count,
    pushed: repo.pushed_at, archived: repo.archived, topics: repo.topics ?? [], contributors,
    fetched: new Date().toISOString(),
  };
}

async function dueRepos(limit: number): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("github_repo_snapshots").select("full_name, fetched_at");
  const fresh = new Map((data ?? []).map((r) => [r.full_name, Date.parse(r.fetched_at)]));
  const now = Date.now();
  return (repoNames as string[]).filter((n) => REPO_NAME.test(n))
    .map((n) => ({ n, at: fresh.get(n.toLowerCase()) ?? 0 }))
    .filter((a) => now - a.at >= FRESH_MS).sort((a, b) => a.at - b.at).slice(0, limit).map((a) => a.n);
}

/** Hourly entry point for repositories: refreshes the oldest batch of developer repos. */
export async function runRepoSync(): Promise<{ refreshed: number; failed: number; remaining: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const batch = await dueRepos(REPO_BATCH);
  const { hashId } = await import("./feed-sync.server");
  const sources = (await import("./feed-sources.json")).default as { github: { login: string; projectIds: string[] }[] };
  const owners = new Map(sources.github.map((o) => [o.login.toLowerCase(), o.projectIds]));
  const prev = new Map<string, string>();
  if (batch.length) {
    const { data: old } = await supabaseAdmin.from("github_repo_snapshots").select("full_name, payload").in("full_name", batch.map((n) => n.toLowerCase()));
    for (const r of old ?? []) prev.set(r.full_name, String((r.payload as { pushed?: string }).pushed ?? ""));
  }
  const feedRows: Record<string, unknown>[] = [];
  const results = await Promise.all(batch.map(async (n) => {
    try {
      const payload = await fetchRepo(n);
      if (!payload) return false;
      // New pushes to a tracked Canton repository become Signal Feed stories.
      const pushed = String(payload["pushed"] ?? ""), before = prev.get(n.toLowerCase());
      const recent = Date.now() - Date.parse(pushed) < 7 * 86_400_000;
      if (pushed && recent && (before === undefined || Date.parse(pushed) > Date.parse(before || "0"))) {
        const owner = n.split("/")[0]!.toLowerCase();
        feedRows.push({ id: hashId(`ghrepo:${n.toLowerCase()}:${pushed}`), url: `${payload["url"] ?? `https://github.com/${n}`}/commits`, title: `${n}: new commits pushed`, description: String(payload["description"] ?? "").slice(0, 400), host: "github.com", source_type: "github", project_ids: owners.get(owner) ?? [], published_at: pushed, meta: { repo: n, event: "RepoPush", login: n.split("/")[0], via: "repo-sync" } });
      }
      await supabaseAdmin.from("github_repo_snapshots").upsert({ full_name: n.toLowerCase(), payload: payload as import("@/integrations/supabase/types").Json, fetched_at: new Date().toISOString() });
      return true;
    } catch { return false; }
  }));
  if (feedRows.length) {
    const { error } = await supabaseAdmin.from("feed_items").upsert(feedRows as never, { onConflict: "id" });
    if (error) console.error("Repo feed upsert failed:", error.message);
  }
  const refreshed = results.filter(Boolean).length;
  const remaining = (await dueRepos(10_000)).length;
  console.log(`GitHub repo sync: refreshed ${refreshed}, failed ${results.length - refreshed}, ${remaining} still due`);
  return { refreshed, failed: results.length - refreshed, remaining };
}
