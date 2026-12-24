// Pure read model for the public v1 API and MCP tools, over the bundled ecosystem snapshot.
import data from "../analyst/knowledge.json";
import type { Doc } from "../analyst/search";
import { REPO_LIMITS } from "./live-config";

import { API_V2_VERSION } from "./versions";
export { API_VERSION, API_V2_VERSION } from "./versions";
const DOCS = (data as { docs: Doc[]; generated?: string }).docs;
/** When the bundled profiles were built. */
export const PROFILES_BUILT_AT = (data as { generated?: string }).generated ?? null;
/** When the project list was last confirmed: the latest successful directory check, else the bundled build. */
export let SNAPSHOT_AT = PROFILES_BUILT_AT;
const BUNDLED = DOCS.filter((d) => d.k === "project");
let PROJECTS = BUNDLED;

type Gh = { owner: string; url: string; repos?: number; stars?: number; forks?: number; followers?: number; last_push?: string; languages?: string[]; top?: { n: string; s: number; d: string }[] };
type Link = { t: string; u: string };

export type LiveOwner = { login: string; fetched_at: string; payload: { url?: string; followers?: number; repos?: { n: string; s?: number; f?: number; l?: string | null; p?: string | null; d?: string | null }[] } | null };
const LIVE_OWNERS = new Map<string, LiveOwner>();
/** Newest stored GitHub refresh among the accounts read so far. */
export let GITHUB_REFRESHED_AT: string | null = null;

/** Merges the daily directory check: its date, and projects it found that the bundle lacks. */
export function applyDirectory(checkedAt: string | null, additions: Record<string, unknown>[]) {
  const known = new Set(BUNDLED.map((p) => p.id));
  const extra = additions.filter((p) => typeof p["id"] === "string" && typeof p["name"] === "string" && !known.has(p["id"] as string)).map((p) => ({
    k: "project", id: p["id"], title: p["name"], url: /^https?:\/\//.test(String(p["website"])) ? p["website"] : undefined, tagline: p["tagline"], categories: p["categories"] ?? [], roles: p["roles"] ?? [],
    desc: ((p["descriptions"] as { text?: string }[] | undefined) ?? []).slice(0, 2).map((d) => d.text ?? "").join(" ").slice(0, 1200),
    github: [], links: ((p["links"] as { type?: string; kind?: string; label?: string; url?: string }[] | undefined) ?? []).filter((l) => /^https?:\/\//.test(l?.url ?? "")).map((l) => ({ t: l.type ?? l.kind ?? l.label ?? "", u: l.url })),
  }) as unknown as Doc);
  PROJECTS = extra.length ? [...BUNDLED, ...extra] : BUNDLED;
  if (checkedAt && (!PROFILES_BUILT_AT || Date.parse(checkedAt) > Date.parse(PROFILES_BUILT_AT))) SNAPSHOT_AT = new Date(checkedAt).toISOString();
}

export function applyGithub(owners: LiveOwner[]) {
  for (const o of owners) {
    LIVE_OWNERS.set(o.login.toLowerCase(), o);
    if (!GITHUB_REFRESHED_AT || Date.parse(o.fetched_at) > Date.parse(GITHUB_REFRESHED_AT)) GITHUB_REFRESHED_AT = o.fetched_at;
  }
}

/** One project's account figures: the stored refresh when there is a newer one, else the bundled row. */
function currentGithub(p: Doc): (Gh & { observed_at?: string })[] {
  const limit = REPO_LIMITS[p.id]?.map((r) => r.toLowerCase());
  return ((p["github"] as (Gh & { observed_at?: string })[] | undefined) ?? []).map((g) => {
    const live = LIVE_OWNERS.get(g.owner.toLowerCase());
    if (!live?.payload?.repos?.length || (g.observed_at && Date.parse(g.observed_at) > Date.parse(live.fetched_at))) return g;
    const repos = live.payload.repos.filter((r) => !limit || limit.includes(`${g.owner}/${r.n}`.toLowerCase()));
    if (!repos.length) return g;
    return {
      owner: g.owner, url: g.url, repos: repos.length, stars: repos.reduce((n, r) => n + (r.s ?? 0), 0), forks: repos.reduce((n, r) => n + (r.f ?? 0), 0),
      followers: live.payload.followers ?? g.followers ?? 0, last_push: repos.map((r) => r.p ?? "").sort().pop() ?? "",
      languages: [...new Set(repos.map((r) => r.l).filter((l): l is string => Boolean(l)))].sort(),
      top: [...repos].sort((a, b) => (b.s ?? 0) - (a.s ?? 0)).slice(0, 6).map((r) => ({ n: `${g.owner}/${r.n}`, s: r.s ?? 0, d: r.d ?? "" })),
      observed_at: live.fetched_at,
    };
  });
}
export const projectOwners = (p: Doc) => ((p["github"] as Gh[] | undefined) ?? []).map((g) => g.owner);

const str = (v: unknown) => (typeof v === "string" ? v : null);
const tagline = (p: Doc) => {
  const t = p["tagline"] as { text?: string } | string | undefined;
  return typeof t === "string" ? t : t?.text ?? null;
};

export function projectSummary(p: Doc) {
  const gh = (p["github"] as Gh[] | undefined) ?? [];
  return {
    project_id: p.id,
    name: p.title,
    tagline: tagline(p),
    categories: (p["categories"] as string[] | undefined) ?? [],
    roles: (p["roles"] as string[] | undefined) ?? [],
    website: str(p.url),
    github_accounts: gh.length,
  };
}

export function projectDetail(p: Doc) {
  return {
    ...projectSummary(p),
    description: str(p["desc"]),
    links: ((p["links"] as Link[] | undefined) ?? []).map((l) => ({ type: l.t, url: l.u })),
    snapshot_at: SNAPSHOT_AT,
    verification_status: "source-reported",
  };
}

export function findProject(id: string): Doc | undefined {
  const n = id.toLowerCase().trim();
  return PROJECTS.find((p) => p.id === n);
}

export function listProjects(opts: { category?: string | null | undefined; q?: string | null | undefined; page?: number; limit?: number }) {
  const page = Math.max(1, Math.floor(opts.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(opts.limit ?? 50)));
  const c = opts.category?.toLowerCase().trim();
  const q = opts.q?.toLowerCase().trim();
  const rows = PROJECTS.filter((p) => !c || ((p["categories"] as string[]) ?? []).some((x) => x.toLowerCase().includes(c)))
    .filter((p) => !q || p.title.toLowerCase().includes(q) || p.id.includes(q))
    .sort((a, b) => a.title.localeCompare(b.title));
  return { data: rows.slice((page - 1) * limit, page * limit).map(projectSummary), page, limit, total: rows.length };
}

export function projectSources(p: Doc) {
  const out: { type: string; url: string; evidence: string }[] = [];
  if (str(p.url)) out.push({ type: "website", url: p.url, evidence: "source-reported" });
  for (const l of (p["links"] as Link[] | undefined) ?? []) if (l.u !== p.url) out.push({ type: l.t, url: l.u, evidence: "source-reported" });
  for (const g of (p["github"] as Gh[] | undefined) ?? []) out.push({ type: "github", url: g.url, evidence: "verified-source" });
  const rank: Record<string, number> = { "verified-source": 4, "source-reported": 3, inferred: 2, unverified: 1 };
  const unique = new Map<string, (typeof out)[number]>();
  for (const row of out) {
    let key = row.url.trim();
    try { const u = new URL(key); u.hash = ""; u.hostname = u.hostname.toLowerCase(); key = u.toString().replace(/\/$/, ""); } catch { /* Preserve source fidelity for non-URL references. */ }
    const previous = unique.get(key);
    if (!previous || (rank[row.evidence] ?? 0) > (rank[previous.evidence] ?? 0)) unique.set(key, row);
  }
  return [...unique.values()];
}

export function projectRepos(p: Doc) {
  return currentGithub(p).map((g) => ({
    owner: g.owner,
    url: g.url,
    repos: g.repos ?? null,
    stars: g.stars ?? null,
    forks: g.forks ?? null,
    languages: g.languages ?? [],
    last_push: g.last_push || null,
    observed_at: g.observed_at ?? null,
    top_repositories: (g.top ?? []).map((r) => ({ full_name: r.n, stars: r.s, description: r.d || null, url: `https://github.com/${r.n}` })),
  }));
}

export const PERIODS = { "7d": 7, "30d": 30, "90d": 90, "365d": 365 } as const;
export type Period = keyof typeof PERIODS;

/** GitHub-visible activity: last push inside the window. An indicator, never proof of deployment. */
export function projectActivity(p: Doc, period: Period, now = Date.now()) {
  const since = new Date(now - PERIODS[period] * 86400000);
  const repos = projectRepos(p);
  const active = repos.filter((r) => r.last_push && new Date(r.last_push) >= since);
  return {
    project_id: p.id,
    period,
    since: since.toISOString(),
    github_accounts: repos.length,
    accounts_pushed_in_period: active.length,
    last_push: repos.map((r) => r.last_push ?? "").sort().pop() || null,
    note: "Public GitHub pushes are an indicator of visible development activity, not proof of Canton deployment.",
  };
}

/** Snapshot age is observation age, never the build or request time. */
export function snapshotFreshness(now = Date.now()) {
  const observed = SNAPSHOT_AT ? Date.parse(SNAPSHOT_AT) : NaN;
  const age = Number.isFinite(observed) ? Math.max(0, Math.floor((now - observed) / 1000)) : null;
  return { snapshot_age_seconds: age, snapshot_stale: age === null || age > 86400, snapshot_stale_after_seconds: 86400, profiles_built_at: PROFILES_BUILT_AT };
}

export function datasetMetadata(version = API_V2_VERSION, now = Date.now()) {
  const cats: Record<string, number> = {};
  for (const p of PROJECTS) for (const c of (p["categories"] as string[]) ?? []) cats[c] = (cats[c] ?? 0) + 1;
  return {
    api_version: version,
    ...snapshotFreshness(now),
    snapshot_at: SNAPSHOT_AT,
    records: { projects: PROJECTS.length, projects_with_github: PROJECTS.filter((p) => ((p["github"] as Gh[]) ?? []).length).length },
    categories: cats,
    license: "Attribution required: Canton Signals, Infiniti Markets LLC. Source copyrights remain with publishers.",
    evidence_statuses: ["verified-source", "source-reported", "inferred", "unverified"],
    refresh: `The project list is checked daily against its official directories (snapshot_at) and GitHub figures come from the site's own daily sync (observed_at per account); longer profile text keeps its build date (profiles_built_at); /v${version.startsWith("1") ? "1" : "2"}/changes reflects live Signal Feed ingestion.`,
  };
}
