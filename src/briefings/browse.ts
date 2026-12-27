/** Search, filter and order for the briefings index. Pure: the page and its tests share it. */
import type { BriefingRow } from "./build";

export const SORTS = [["default", "Default order"], ["news", "Newest headline"], ["az", "A to Z"]] as const;
export type Sort = (typeof SORTS)[number][0];
export const readSort = (v: unknown): Sort => (v === "news" || v === "az" ? v : "default");

export type BrowseSearch = { q?: string; cat?: string; sort?: string; company?: string };
/** Keeps only the filled-in values, so a default view has a clean address. */
export function browseSearch(raw: Record<string, unknown>): BrowseSearch {
  const text = (k: string, max: number) => { const v = raw[k]; return typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : ""; };
  const q = text("q", 80), cat = text("cat", 80), sort = readSort(raw["sort"]), company = text("company", 120).trim().toLowerCase();
  return { ...(q ? { q } : {}), ...(cat ? { cat } : {}), ...(sort !== "default" ? { sort } : {}), ...(company ? { company } : {}) };
}

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean);
/** Every word must appear in the name, tagline, category or a network role. */
export function searchRows(rows: BriefingRow[], q: string): BriefingRow[] {
  const find = words(q); if (!find.length) return rows;
  return rows.filter((r) => { const hay = `${r.name} ${r.line} ${r.category} ${r.roles.join(" ")}`.toLowerCase(); return find.every((w) => hay.includes(w)); });
}
export const filterRows = (rows: BriefingRow[], q: string, cat: string) => searchRows(rows, q).filter((r) => !cat || r.category === cat);

/** Default keeps the published order. Newest headline puts dated headlines first; companies without one keep their order after them. */
export function sortRows(rows: BriefingRow[], sort: Sort): BriefingRow[] {
  if (sort === "az") return [...rows].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  if (sort === "news") return rows.map((r, i) => [r, i] as const).sort((a, b) => (b[0].headline?.date ?? "").localeCompare(a[0].headline?.date ?? "") || a[1] - b[1]).map(([r]) => r);
  return rows;
}

/** Categories by size. The largest `top` are chips, the rest go in the More menu. Which is which never depends on the search. */
export function categoryGroups(rows: BriefingRow[], top = 8): { chips: string[]; more: string[] } {
  const n = new Map<string, number>(); for (const r of rows) n.set(r.category, (n.get(r.category) ?? 0) + 1);
  const all = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  return all.length <= top + 1 ? { chips: all, more: [] } : { chips: all.slice(0, top), more: all.slice(top).sort((a, b) => a.localeCompare(b)) };
}
export function categoryCounts(rows: BriefingRow[]): Map<string, number> {
  const n = new Map<string, number>(); for (const r of rows) n.set(r.category, (n.get(r.category) ?? 0) + 1); return n;
}

/** "In the news": strictly the newest dated headlines. A story that names several companies appears once, under the first of them. Five, or three when fewer than five exist, so the small cards fill their rows. */
export function leadRows(rows: BriefingRow[]): BriefingRow[] {
  const seen = new Set<string>(), dated = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.headline?.date ?? ""));
  const newest = sortRows(dated, "news").filter((r) => { const k = r.headline?.url ?? ""; return !seen.has(k) && !!seen.add(k); });
  return newest.slice(0, newest.length >= 5 ? 5 : newest.length >= 3 ? 3 : newest.length);
}

export function neighbours(rows: BriefingRow[], slug: string): { prev: BriefingRow | null; next: BriefingRow | null } {
  const i = rows.findIndex((r) => r.slug === slug);
  return i < 0 ? { prev: null, next: null } : { prev: rows[i - 1] ?? null, next: rows[i + 1] ?? null };
}

/** What the web search is asked. Quoted, so results are about the company, not words in its name. */
export const searchQuestion = (name: string) => `"${name.replace(/"/g, "")}" Canton Network`;
export const initials = (name: string) => name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
