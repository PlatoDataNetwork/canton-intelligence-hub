import { queryOptions } from "@tanstack/react-query";
import { parseIndex } from "@/developers/data";
import { feedSlug } from "@/lib/feed-slug";
import { feedStamp } from "@/lib/feed-stamp";
import { buildIndex, type Index } from "./search";
import type { Doc, Kind, SignalHit } from "./types";

const get = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
};
const clip = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 400);

type Project = { id: string; name: string; tagline?: string | { text?: string } | null; descriptions?: { text?: string }[]; categories?: string[]; roles?: string[]; utilities?: string[] };
async function projects(): Promise<Doc[]> {
  const d = await get<{ projects: Project[] }>("/canton/data/registry.json");
  return Object.values(d.projects).map((p) => ({
    id: `project:${p.id}`, kind: "project", title: p.name, text: clip((typeof p.tagline === "string" ? p.tagline : p.tagline?.text) || p.descriptions?.[0]?.text),
    tags: [...(p.categories ?? []), ...(p.roles ?? []), ...(p.utilities ?? [])].join(" "), href: `/registry/${encodeURIComponent(p.id)}`, note: ["Project Registry", ...(p.categories ?? []).slice(0, 2)].join(", "),
  }));
}
/** Repositories and developers share one file: the Canton core and directory list behind /developers. */
let people: Promise<ReturnType<typeof parseIndex>> | null = null;
const developerFile = () => (people ??= get<Parameters<typeof parseIndex>[0]>("/canton/data/developers/index.json").then(parseIndex).catch((e: unknown) => { people = null; throw e; }));
async function repos(): Promise<Doc[]> {
  const { repoMeta } = await developerFile();
  return Object.entries(repoMeta).map(([name, m]) => ({ id: `repo:${name}`, kind: "repo", title: name, text: m.l ? `${m.l} repository from ${m.o}.` : `Repository from ${m.o}.`, tags: "github", href: `/repo/${name.split("/").map(encodeURIComponent).join("/")}`, note: "GitHub repository" }));
}
async function developers(): Promise<Doc[]> {
  const { rows } = await developerFile();
  return rows.map((d) => ({
    id: `developer:${d.id}`, kind: "developer", title: d.name || d.login || d.id, tags: [d.login, ...d.aka, ...d.orgs].filter(Boolean).join(" "), href: `/developers/${encodeURIComponent(d.id)}`, note: d.login && d.login !== d.name ? `Developer, @${d.login}` : "Developer",
    text: `${d.commits.toLocaleString("en-US")}${d.cp ? "+" : ""} recorded commits in ${d.repos.length.toLocaleString("en-US")} tracked ${d.repos.length === 1 ? "repository" : "repositories"}${d.last ? `, most recently ${d.last}` : ""}.`,
  }));
}
type Report = { id: string; title: string; desc?: string; kind?: string; sector?: string; date?: string };
async function research(): Promise<Doc[]> {
  const lists = await Promise.all(["core", "deepdives", "editorial", "library", "rwa", "validators"].map((n) => get<Report[]>(`/canton/research/${n}-2026.json`)));
  return [...new Map(lists.flat().map((r) => [r.id, r])).values()].map((r) => ({ id: `research:${r.id}`, kind: "research", title: r.title, text: clip(r.desc), tags: `${r.kind ?? ""} ${r.sector ?? ""}`, href: `/research/${encodeURIComponent(r.id)}`, note: r.kind || "Research" }));
}

export type Library = { index: Index; sizes: Partial<Record<Kind, number>>; missing: Kind[] };
/** Everything that is searched in the browser. A part that fails to load is named, and the rest still works. */
export const libraryQuery = queryOptions({
  queryKey: ["oracle", "library"], staleTime: Infinity, gcTime: Infinity, retry: false,
  queryFn: async (): Promise<Library> => {
    const parts = [["project", projects], ["repo", repos], ["developer", developers], ["research", research]] as const;
    const read = await Promise.allSettled(parts.map(([, f]) => f()));
    const docs: Doc[] = [], sizes: Library["sizes"] = {}, missing: Kind[] = [];
    read.forEach((r, i) => { const kind = parts[i]![0]; if (r.status === "fulfilled") { docs.push(...r.value); sizes[kind] = r.value.length; } else missing.push(kind); });
    if (!docs.length) throw new Error("Nothing loaded");
    return { index: buildIndex(docs), sizes, missing };
  },
});
export const signalDoc = (s: SignalHit): Doc => ({ id: `signal:${s.id}`, kind: "signal", title: s.title, text: clip(s.description), tags: "", href: `/signals/${feedSlug(s.title)}`, note: [s.host, s.published_at ? feedStamp(s.published_at) : ""].filter(Boolean).join(", ") });
export const signalsQuery = (q: string) => queryOptions({
  queryKey: ["oracle", "signals", q], staleTime: 5 * 60_000, retry: 1, enabled: q.length > 1,
  queryFn: async () => (/[\p{L}\p{N}]{2}/u.test(q) ? (await get<{ items: SignalHit[] }>(`/api/public/signal-search?q=${encodeURIComponent(q)}`)).items : []).map(signalDoc),
});
