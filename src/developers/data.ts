import { queryOptions } from "@tanstack/react-query";
import { isNewerGithubMetadata, loadGithubSnapshot, type GithubSnapshot } from "@/research/github-snapshot";

/** Built by scripts/developers-build.py into public/canton/data/developers/. */
const BASE = "/canton/data/developers";
/** Must equal DEV_SHARDS / REPO_SHARDS in the build script (checked by data.test.ts). */
export const DEV_SHARDS = 512, REPO_SHARDS = 64;

/** [repo full name, commits, commits in last 365d, first commit, last commit]; null = not known (outside GitHub's stats top 100). */
export type DevRepo = [string, number, number | null, string | null, string | null];
export type Scope = "canton_core" | "directory" | "feed" | "org";
export const SCOPES: Scope[] = ["canton_core", "directory", "feed", "org"];
export const SCOPE_LABELS: Record<Scope, string> = { canton_core: "Canton core", directory: "Directory", feed: "Feed", org: "Org" };
export type Peer = [id: string, name: string, login: string | null, gid: number | null, shared: number];
export type Developer = {
  id: string; name: string; aka: string[]; scope: Scope; commits: number; c365: number | null; first: string | null; last: string | null; months: number | null; repos: DevRepo[];
  login?: string; gid?: number; company?: string; location?: string; blog?: string; x?: string; aorgs?: string[];
  /** cp: last-year commits are a lower bound; lp: last commit is the newest known one. */
  cp?: 1; lp?: 1; rank?: number; rankOf?: number; rankGroup?: "canton" | "feed"; peers?: Peer[];
};
export type Repo = { n: string; d: string; l: string; s: number | null; f: number | null; o: string; u: string; st: string; m: number | null; day: number[]; c?: number; k?: number; at?: string; dayEnd?: string; x?: 1 };

/** One list row: compact, no repo details. */
export type DevRow = { id: string; name: string; login: string | null; gid: number | null; scope: Scope; commits: number; c365: number | null; last: string | null; months: number | null; repos: string[]; aka: string[]; cp: boolean; lp: boolean; orgs: string[] };
type RawIndex = { generated: string; dailyEnd: string; exported?: string; shards: number; repoShards: number; counts: Record<Scope, number>; rankOf: Record<string, number>; repos: [string, string, string][]; devs: unknown[][] };
export type DevIndex = { generated: string; pulled?: string; dailyEnd: string; shards: number; repoShards: number; counts: Record<Scope, number>; rankOf: Record<string, number>; rows: DevRow[]; repoMeta: Record<string, { o: string; l: string }> };

/** Same hash as shard() in scripts/developers-build.py. */
export function shardOf(s: string, n: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 4294967296;
  return h % n;
}

export function parseIndex(raw: RawIndex): DevIndex {
  const repoMeta: DevIndex["repoMeta"] = {};
  for (const [n, o, l] of raw.repos) repoMeta[n] = { o, l };
  const rows = raw.devs.map((r): DevRow => {
    const flags = (r[11] as number) || 0;
    return {
      id: r[0] as string, name: r[1] as string, login: (r[2] as string) || null, gid: (r[3] as number) || null, scope: SCOPES[r[4] as number]!,
      commits: r[5] as number, c365: r[6] as number | null, last: r[7] as string | null, months: r[8] as number | null,
      repos: ((r[9] as number[]) || []).map((i) => raw.repos[i]![0]), aka: (r[10] as string[]) || [], cp: !!(flags & 1), lp: !!(flags & 2), orgs: (r[12] as string[]) || [],
    };
  });
  return { generated: raw.generated, dailyEnd: raw.dailyEnd, shards: raw.shards, repoShards: raw.repoShards, counts: raw.counts, rankOf: raw.rankOf, rows, repoMeta };
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}/${path}`, { cache: "no-store" });
  if (!r.ok) throw new Error("Could not load developers.");
  return await r.json() as T;
}

let snapshot: Promise<GithubSnapshot | null> | null = null;
/** The daily-refreshed GitHub snapshot (stars/forks/description); null when unavailable. */
export function resetGithubSnapshot() { snapshot = null; }
function freshSnapshot() {
  snapshot ??= loadGithubSnapshot().catch(() => null);
  return snapshot;
}
function overlayRepo(repo: Repo, fresh: GithubSnapshot) {
  const live = fresh.repos[repo.n.toLowerCase()], det = fresh.details?.[repo.n.toLowerCase()];
  if (!isNewerGithubMetadata(repo.at, det?.at)) return;
  if (live) { repo.s = live[0]; repo.f = live[1]; }
  if (det) { repo.d = det.d ?? ""; repo.l = det.l ?? ""; repo.at = det.at; }
}

/** "main" = Canton core + directory (the default list); "feed" = feed + org-only accounts. */
export const developerIndexQuery = (part: "main" | "feed") => queryOptions({
  queryKey: ["developers", "index", part],
  queryFn: async (): Promise<DevIndex> => {
    const idx = parseIndex(await getJson<RawIndex>(part === "main" ? "index.json" : "index-feed.json"));
    const fresh = await freshSnapshot();
    if (fresh) {
      if (fresh.latest) idx.pulled = fresh.latest;
      for (const [n, m] of Object.entries(idx.repoMeta)) { const det = fresh.details?.[n.toLowerCase()]; if (det?.l) m.l = det.l; }
    }
    return idx;
  },
  staleTime: 60 * 60_000,
});

export type DevProfile = { dev: Developer; repos: Record<string, Repo>; pulled?: string | undefined };
/** One profile: its detail shard plus only the repository shards its repos live in. */
export const developerQuery = (id: string, shards = DEV_SHARDS, repoShards = REPO_SHARDS) => queryOptions({
  queryKey: ["developers", "profile", id],
  queryFn: async (): Promise<DevProfile | null> => {
    const shard = await getJson<Record<string, Developer>>(`d/${shardOf(id, shards)}.json`);
    const raw = shard[id];
    if (!raw) return null;
    const dev: Developer = { ...raw, aka: raw.aka ?? [], repos: raw.repos ?? [], c365: raw.c365 ?? null, first: raw.first ?? null, last: raw.last ?? null, months: raw.months ?? null };
    const keys = [...new Set(dev.repos.map((r) => shardOf(r[0].toLowerCase(), repoShards)))];
    const parts = await Promise.all(keys.map((k) => getJson<Record<string, Repo>>(`r/${k}.json`)));
    const repos: Record<string, Repo> = {};
    for (const p of parts) for (const r of dev.repos) if (p[r[0]]) repos[r[0]] = p[r[0]]!;
    const fresh = await freshSnapshot();
    if (fresh) for (const repo of Object.values(repos)) overlayRepo(repo, fresh);
    return { dev, repos, pulled: fresh?.latest ?? undefined };
  },
  staleTime: 60 * 60_000,
});

/** Scope filter value: one scope, the default "all", or Canton core + Directory. */
export type ScopeFilter = Scope | "all" | "canton";
export const SCOPE_FILTERS: [ScopeFilter, string][] = [["all", "All scopes"], ["canton_core", "Canton core"], ["canton", "Canton core + Directory"], ["directory", "Directory"], ["org", "Org"], ["feed", "Feed"]];
export const DEFAULT_SCOPE: ScopeFilter = "all";
/** List order across scopes: Canton core first, then Directory, Org, Feed; the chosen sort applies within each. */
export const SCOPE_ORDER: Record<Scope, number> = { canton_core: 0, directory: 1, org: 2, feed: 3 };
export const scopeMatches = (f: ScopeFilter, s: Scope) => f === "all" || (f === "canton" ? s === "canton_core" || s === "directory" : s === f);

/** Rank within the developer's own group: Canton core + Directory together, Feed apart, Org unranked. */
export function rankRows(rows: DevRow[]) {
  const rank = new Map<string, number>(); let canton = 0, feed = 0;
  for (const d of rows) {
    if (d.scope === "canton_core" || d.scope === "directory") rank.set(d.id, ++canton);
    else if (d.scope === "feed") rank.set(d.id, ++feed);
  }
  return rank;
}

/** Whether the feed/org index has to be loaded for this filter. */
export const needsFeedIndex = (f: ScopeFilter) => f === "all" || f === "feed" || f === "org";

/** Exact GitHub link when the login is known; else names that look like logins get a direct link, others a user search. */
export const githubLink = (name: string, login?: string | null) => login ? `https://github.com/${login}` : /^[A-Za-z0-9-]{1,39}$/.test(name) ? `https://github.com/${name}` : `https://github.com/search?q=${encodeURIComponent(name)}&type=users`;
export const isLogin = (name: string) => /^[A-Za-z0-9-]{1,39}$/.test(name);
export const initials = (name: string) => name.split(/[\s_.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
export const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

/** Active = committed within 90 days of the snapshot date. */
export const isActive = (d: { last: string | null }, end: string) => !!d.last && (Date.parse(end) - Date.parse(d.last)) / 86_400_000 <= 90;

export const LANG_COLORS: Record<string, string> = { TypeScript: "#3178c6", JavaScript: "#f1e05a", Scala: "#c22d40", Haskell: "#5e5086", Rust: "#f74c00", Go: "#00ADD8", Python: "#3572A5", Java: "#e76f00", Kotlin: "#A97BFF", Solidity: "#8a9bb0", Shell: "#89e051", Daml: "#5b8def", "C++": "#f34b7d", HTML: "#e34c26", CSS: "#563d7c", Nix: "#7e7eff", Dart: "#00B4AB", Swift: "#F05138", Ruby: "#e0115f", "C#": "#178600", PHP: "#4F5D95", Vue: "#41b883", Svelte: "#ff3e00" };
