import { queryOptions } from "@tanstack/react-query";

/** Shapes of the committed static snapshots (public/canton/data). Read-only; no figures are derived beyond simple counts/sums. */
export type Link = { type: string; url: string; source?: string; status?: string };
export type Rel = { a: string; b: string; kind: string; evidence: string; url: string };
export type News = { url: string; kind: string; title: string; published: string; projects: string[] };
export type Proj = {
  id: string; name: string; logo?: string; website?: string; verification: string; roles: string[]; utilities: string[]; categories: string[];
  tagline?: { text: string; source?: string }; descriptions: { text: string; source: string; url: string }[];
  facts: Record<string, { value?: string; source?: string; url?: string }>; links: Link[];
  sources: { name: string; kind: string; url: string; fetched_at?: string }[];
  adoption: { stage: string; stage_index: number; news_mentions: number }; completeness: number; relationship_count: number;
};
type Win = { commits: number; contributors: number };
export type Repo = {
  full_name: string; description?: string; url: string; language?: string; stars: number; forks: number; pushed_at?: string; archived?: boolean;
  seed?: boolean; canton_reference?: boolean; projects: string[]; state?: string;
  analysis?: { windows: Record<string, Win>; commits_prev_90d: number; monthly: { m: string; commits: number }[]; contributors_total?: number };
  momentum: { score: number | null; weight_covered?: number };
};
export type Registry = {
  generated: string; generated_at?: string; projects: Proj[]; relationships: Rel[]; news: News[]; stages: string[];
  coverage: { records: Record<string, number> }; community: { forum: { fetched_at?: string; stats?: Record<string, number> } };
};
export type Github = { generated: string; orgs: Record<string, unknown>; repos: Repo[] };
export type Doc = { id: string; kind: string; date: string; author: string; title: string; desc: string; file: string; wordCount?: string };
export type Snapshot = { R: Registry; G: Github; docs: Doc[]; coreCount: number; P: Record<string, Proj>; repoBy: Record<string, Repo[]> };

async function j<T>(u: string): Promise<T> {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`Could not load ${u.split("/").pop()} (HTTP ${r.status}).`);
  return r.json() as Promise<T>;
}

export const snapshotQuery = queryOptions({
  queryKey: ["canton-snapshot"],
  staleTime: 60 * 60_000,
  queryFn: async (): Promise<Snapshot> => {
    const [R, G, core, lib, rwa] = await Promise.all([j<Registry>("/canton/data/registry.json"), j<Github>("/canton/data/github.json"), j<Doc[]>("/canton/research/core-2026.json"), j<Doc[]>("/canton/research/library-2026.json"), j<Doc[]>("/canton/research/rwa-2026.json")]);
    const P: Record<string, Proj> = {}; R.projects.forEach((p) => (P[p.id] = p));
    const repoBy: Record<string, Repo[]> = {}; G.repos.forEach((x) => x.projects.forEach((id) => (repoBy[id] ??= []).push(x)));
    // Same order the static dashboard uses for counts; listing pages re-sort newest first.
    return { R, G, docs: core.concat(lib, rwa), coreCount: core.length, P, repoBy };
  },
});

/** Total stories held in the database. Null while loading or when the count cannot be read. */
export const feedCountQuery = queryOptions({
  queryKey: ["feed-count"],
  staleTime: 5 * 60_000,
  queryFn: async (): Promise<number | null> => {
    try {
      const r = await fetch("/api/public/feed-count");
      if (!r.ok) return null;
      const d = (await r.json()) as { total?: unknown };
      return typeof d.total === "number" && Number.isFinite(d.total) ? d.total : null;
    } catch {
      return null;
    }
  },
});

/** A missing count is shown as a dash, never as a smaller or guessed number. */
export const feedCountLabel = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "—" : num(n));

export const analysed = (rs: Repo[]) => rs.filter((r) => r.analysis);
export const num = (n: number) => n.toLocaleString("en-US");
export const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
export const docTime = (d: Doc) => Date.parse(d.date) || 0;

/** Same log-commit-weighted momentum score as the static dashboard's projGh(). */
export function projectGit(repos: Repo[]) {
  const an = analysed(repos), sc = an.filter((r) => r.momentum.score != null);
  let w = 0, s = 0; sc.forEach((r) => { const k = Math.log1p(r.analysis!.windows["365d"]!.commits) + 1; w += k; s += k * (r.momentum.score as number); });
  const sum = (p: string) => an.reduce((a, r) => a + (r.analysis!.windows[p]?.commits ?? 0), 0);
  return { an, score: sc.length ? s / w : null, c90: sum("90d"), c365: sum("365d"), prev90: an.reduce((a, r) => a + r.analysis!.commits_prev_90d, 0) };
}

/** Sum of observed monthly commits across repositories (presentation of existing per-repo monthly series). */
export function monthlyCommits(repos: Repo[]) {
  const m: Record<string, number> = {};
  analysed(repos).forEach((r) => r.analysis!.monthly?.forEach((x) => (m[x.m] = (m[x.m] || 0) + x.commits)));
  return Object.keys(m).sort().map((k) => ({ m: k, commits: m[k]! }));
}
