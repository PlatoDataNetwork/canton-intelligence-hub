// Pure read model for the public v1 API and MCP tools, over the bundled ecosystem snapshot.
import data from "../analyst/knowledge.json";
import type { Doc } from "../analyst/search";

import { API_V2_VERSION } from "./versions";
export { API_VERSION, API_V2_VERSION } from "./versions";
const DOCS = (data as { docs: Doc[]; generated?: string }).docs;
export const SNAPSHOT_AT = (data as { generated?: string }).generated ?? null;
const PROJECTS = DOCS.filter((d) => d.k === "project");

type Gh = { owner: string; url: string; repos?: number; stars?: number; forks?: number; followers?: number; last_push?: string; languages?: string[]; top?: { n: string; s: number; d: string }[] };
type Link = { t: string; u: string };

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
  return ((p["github"] as Gh[] | undefined) ?? []).map((g) => ({
    owner: g.owner,
    url: g.url,
    repos: g.repos ?? null,
    stars: g.stars ?? null,
    forks: g.forks ?? null,
    languages: g.languages ?? [],
    last_push: g.last_push ?? null,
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
  return { snapshot_age_seconds: age, snapshot_stale: age === null || age > 86400, snapshot_stale_after_seconds: 86400 };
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
    refresh: `Registry is a bundled, dated snapshot rebuilt offline; /v${version.startsWith("1") ? "1" : "2"}/changes reflects live Signal Feed ingestion.`,
  };
}
