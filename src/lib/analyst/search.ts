import data from "./knowledge.json";

export type Doc = {
  k: "project" | "canton" | "whitepaper" | "news";
  id: string;
  title: string;
  url: string;
  [key: string]: unknown;
};

const DOCS = (data as { docs: Doc[] }).docs;
export const KNOWLEDGE_GENERATED = (data as { generated?: string }).generated ?? "";

const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
let index: { doc: Doc; title: string; body: string }[] | null = null;
const getIndex = () =>
  (index ??= DOCS.map((doc) => ({ doc, title: doc.title.toLowerCase(), body: JSON.stringify(doc).toLowerCase() })));

/** Keyword search across projects, Canton pages, white paper and news. */
export function searchKnowledge(query: string, opts: { kind?: Doc["k"] | undefined; limit?: number | undefined } = {}): Doc[] {
  const q = tokens(query);
  const phrase = query.toLowerCase().trim();
  const scored: { doc: Doc; s: number }[] = [];
  for (const row of getIndex()) {
    if (opts.kind && row.doc.k !== opts.kind) continue;
    let s = 0;
    if (phrase && row.title === phrase) s += 50;
    else if (phrase && row.title.includes(phrase)) s += 20;
    for (const t of q) {
      if (row.title.includes(t)) s += 6;
      const hits = row.body.split(t).length - 1;
      if (hits) s += Math.min(hits, 8);
    }
    if (row.doc.k === "project" && s) s += 2;
    if (s) scored.push({ doc: row.doc, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, opts.limit ?? 8).map((r) => r.doc);
}

/** Exact registry-id match only (no fuzzy search), for values that feed model instructions. */
export function getProjectById(id: string): Doc | undefined {
  const n = id.toLowerCase().trim();
  return DOCS.find((d) => d.k === "project" && d.id === n);
}

/** Resolve whole identifiers/names, never isolated tokens from a longer query. */
export function resolveProject(input: string): { doc: Doc; matched: { kind: "exact_id" | "exact_name" | "fuzzy"; query: string; resolved_id: string } } | undefined {
  const query = input.trim();
  const n = query.toLowerCase();
  const projects = DOCS.filter(d => d.k === "project");
  const exactId = projects.find(d => d.id.toLowerCase() === n);
  const exactName = projects.find(d => d.title.toLowerCase() === n);
  const exact = exactId ?? exactName;
  if (exact) return { doc: exact, matched: { kind: exactId ? "exact_id" : "exact_name", query, resolved_id: exact.id } };
  // Whole-name punctuation/spacing variations are useful; partial tokens and short guesses are not.
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const whole = normalize(query);
  if (whole.length < 5) return undefined;
  const candidates = projects.filter(d => normalize(d.id) === whole || normalize(d.title) === whole);
  const doc = candidates.length === 1 ? candidates[0] : undefined;
  return doc ? { doc, matched: { kind: "fuzzy", query, resolved_id: doc.id } } : undefined;
}

export function getProject(idOrName: string): Doc | undefined {
  return resolveProject(idOrName)?.doc;
}

export function listProjects(category?: string): { id: string; name: string; categories: unknown }[] {
  const c = category?.toLowerCase();
  return DOCS.filter((d) => d.k === "project")
    .filter((d) => !c || JSON.stringify(d["categories"]).toLowerCase().includes(c))
    .map((d) => ({ id: d.id, name: d.title, categories: d["categories"] }));
}

export function ecosystemStats() {
  const projects = DOCS.filter((d) => d.k === "project");
  const cats: Record<string, number> = {};
  let gh = 0;
  for (const p of projects) {
    for (const c of (p["categories"] as string[]) ?? []) cats[c] = (cats[c] ?? 0) + 1;
    if ((p["github"] as unknown[])?.length) gh++;
  }
  type Gh = { stars?: number; repos?: number; last_push?: string }[];
  const gsum = projects
    .filter((p) => (p["github"] as Gh)?.length)
    .map((p) => {
      const g = p["github"] as Gh;
      return {
        project: p.title,
        stars: g.reduce((a, x) => a + (x.stars ?? 0), 0),
        repos: g.reduce((a, x) => a + (x.repos ?? 0), 0),
        last_push: g.map((x) => x.last_push ?? "").sort().pop() ?? "",
      };
    });
  return {
    projects: projects.length,
    github_scope: "Whole public GitHub organisation footprints, not Canton-specific repository or development totals.",
    top_github_organisation_footprints_by_stars: [...gsum].sort((a, b) => b.stars - a.stars).slice(0, 12),
    most_recent_github_pushes: [...gsum].sort((a, b) => b.last_push.localeCompare(a.last_push)).slice(0, 12),
    projects_with_github: gh,
    canton_pages: DOCS.filter((d) => d.k === "canton").length,
    news: DOCS.filter((d) => d.k === "news").length,
    categories: cats,
    snapshot: KNOWLEDGE_GENERATED,
  };
}

const SITE = "https://canton.w3ai.io";
/** Our own page for a doc: Registry pages for projects, our white paper pages; external only when we host no copy. */
export function siteUrl(d: Doc): string {
  if (d.k === "project") return `${SITE}/registry/${encodeURIComponent(d.id)}`;
  if (d.url?.startsWith("/")) return `${SITE}${d.url}`;
  return d.url || SITE;
}

/** Compact text rendering for model context. */
export function docToText(d: Doc, max = 1800): string {
  return `[${d.k}] ${d.title} — ${siteUrl(d)}\n${JSON.stringify({ ...d, k: undefined, title: undefined, url: undefined })}`.slice(0, max);
}
