import { NAV_GROUPS } from "./nav";

export type Filters = { q: string; type: string; cat: string; git: string; field: string; sort: string; kind: string; exact: boolean };
export type Hit = { name: string; desc: string; href: string; kind: string; published: string; stars: number; git?: boolean; external: boolean };
export type Results = { projects: Hit[]; research: Hit[]; repos: Hit[]; news: Hit[]; counts: { projects: number; research: number; repos: number; news: number } };

/** Public search-only key restricted to the "canton" index (see scripts/algolia-sync.mjs). */
const ALGOLIA = { app: "QJ6HNLBSO1", key: "c82c4791f07a59b9990a22bf5ba31ed6", index: "canton" };

export async function algoliaSearch(F: Filters): Promise<Results> {
  const filters: string[] = [];
  if (F.cat) filters.push(`categories:"${F.cat.replace(/"/g, "")}"`);
  if (F.git) filters.push(`git:${F.git === "yes"}`);
  if (F.kind) filters.push(`kind:"${F.kind.replace(/"/g, "")}"`);
  const body: Record<string, unknown> = {
    query: F.exact ? `"${F.q.replace(/"/g, "")}"` : F.q,
    hitsPerPage: 1000, facets: ["type"],
    attributesToRetrieve: ["type", "name", "desc", "kind", "published", "stars", "href", "external", "git"],
  };
  if (filters.length) body["filters"] = filters.join(" AND ");
  if (F.field === "name") body["restrictSearchableAttributes"] = ["name"];
  const r = await fetch(`https://${ALGOLIA.app.toLowerCase()}-dsn.algolia.net/1/indexes/${ALGOLIA.index}/query`, {
    method: "POST", headers: { "X-Algolia-Application-Id": ALGOLIA.app, "X-Algolia-API-Key": ALGOLIA.key, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error("algolia");
  const j = (await r.json()) as { facets?: { type?: Record<string, number> }; hits: Array<{ type?: string; name?: string; desc?: string; href?: string; kind?: string; published?: string; stars?: number; git?: boolean; external?: boolean }> };
  const f = j.facets?.type ?? {};
  const out: Results = { projects: [], research: [], repos: [], news: [], counts: { projects: f['project'] || 0, research: f['research'] || 0, repos: f['repo'] || 0, news: f['news'] || 0 } };
  for (const h of j.hits) {
    const item: Hit = { name: String(h.name ?? ""), desc: String(h.desc ?? ""), href: String(h.href ?? ""), kind: String(h.kind ?? ""), published: String(h.published ?? ""), stars: Number(h.stars) || 0, git: !!h.git, external: !!h.external };
    const k = ({ project: "projects", research: "research", repo: "repos", news: "news" } as const)[String(h.type) as "project"];
    if (k) out[k].push(item);
  }
  return out;
}

type Reg = { projects: { id: string; name: string; categories?: string[]; roles: string[]; descriptions: { text: string }[]; utilities?: string[] }[]; news: { title: string; url: string; kind?: string; published?: string }[] };
let reg: Promise<Reg> | null = null;
export const loadRegistry = (): Promise<Reg> => (reg ??= fetch("/canton/data/registry.json").then((r) => { if (!r.ok) { reg = null; throw new Error("registry"); } return r.json(); }));

/** Offline fallback when Algolia is unreachable: projects and news from the registry snapshot. */
export async function localSearch(F: Filters): Promise<Results> {
  const R = await loadRegistry();
  const t = F.q.toLowerCase();
  const words = F.exact ? [t] : t.split(/\s+/).filter(Boolean);
  const hit = (...xs: unknown[]) => { const v = xs.flat().join(" ").toLowerCase(); return words.every((w) => v.includes(w)); };
  const nameOnly = F.field === "name";
  let projects = R.projects.filter((p) => nameOnly ? hit(p.name, p.id) : hit(p.name, p.id, p.descriptions.map((d) => d.text), p.utilities ?? [], p.roles, p.categories ?? []));
  if (F.cat) projects = projects.filter((p) => (p.categories ?? []).includes(F.cat) || p.roles.includes(F.cat));
  let news = R.news.filter((n) => hit(n.title));
  if (F.kind) news = news.filter((n) => n.kind === F.kind);
  return {
    projects: projects.map((p) => ({ name: p.name, desc: (p.descriptions[0]?.text || "").slice(0, 160), href: "#/project/" + p.id, kind: "", published: "", stars: 0, external: false })),
    research: [], repos: [],
    news: news.map((n) => ({ name: n.title, desc: "", href: n.url, kind: n.kind || "", published: n.published || "", stars: 0, external: true })),
    counts: { projects: projects.length, research: 0, repos: 0, news: news.length },
  };
}

export const PAGES = NAV_GROUPS.flatMap(([g, items]) => items.map(([k, l]) => ({ k, l, g })));
