import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COMPANIES, buildBriefing, findCompany, namesCompany, type Briefing, type Github, type RegistryData, type Story } from "./build";

const registry = async () => (await import("../../public/canton/data/registry.json")).default as unknown as RegistryData;

async function githubOf(id: string): Promise<Github | null> {
  const [d, live] = await Promise.all([import("@/lib/public-api/data"), import("@/lib/public-api/live-snapshot.server")]);
  const p = d.findProject(id); if (!p) return null;
  await live.refreshGithub(d.projectOwners(p));
  const rows = d.projectRepos(p).filter((x) => x.repos), first = rows[0]; if (!first) return null;
  const last = (f: (x: (typeof rows)[number]) => string | null) => rows.map((x) => f(x) ?? "").sort().at(-1) || null;
  return { accounts: rows.length, repos: rows.reduce((n, x) => n + (x.repos ?? 0), 0), stars: rows.reduce((n, x) => n + (x.stars ?? 0), 0), lastPush: last((x) => x.last_push), observedAt: last((x) => x.observed_at), url: first.url };
}

/** The site's own stories that name the company in the headline. Search-result titles cut with "..." or "|" are left out. */
async function storiesOf(id: string, name: string): Promise<Story[]> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.from("feed_items").select("title,url,host,published_at").in("source_type", ["web", "muse"]).contains("project_ids", [id])
    .not("published_at", "is", null).order("published_at", { ascending: false }).limit(30);
  if (error) throw new Error("stories unavailable");
  return (data ?? []).filter((x) => x.title && /^https?:\/\//.test(x.url) && namesCompany(x.title, { id, name }))
    .map((x) => ({ title: x.title, url: x.url, date: (x.published_at ?? "").slice(0, 10), source: (x.host ?? "").replace(/^www\./, "") === "canton.w3ai.io" ? "Canton Signals" : (x.host ?? "").replace(/^www\./, "") }));
}

const quiet = async <T>(what: string, p: Promise<T>, none: T): Promise<T> => { try { return await p; } catch (e) { console.error(`briefing ${what} unavailable`, e instanceof Error ? e.message : ""); return none; } };

export const getBriefing = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ company: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }): Promise<Briefing | null> => {
    const entry = findCompany(data.company); if (!entry) return null;
    const r = await registry(), c = r.projects.find((p) => p.id === entry.id); if (!c) return null;
    const [stories, github] = await Promise.all([quiet("stories", storiesOf(c.id, c.name), []), quiet("GitHub", githubOf(c.id), null)]);
    return buildBriefing(entry, r, { stories, github });
  });

export type BriefingRow = { slug: string; name: string; category: string; line: string };
export const listBriefings = createServerFn({ method: "GET" }).handler(async (): Promise<BriefingRow[]> => {
  const by = new Map((await registry()).projects.map((p) => [p.id, p]));
  return COMPANIES.flatMap((e) => { const p = by.get(e.id); return p ? [{ slug: e.slug, name: p.name, category: p.categories?.[0] ?? "Uncategorised", line: p.tagline?.text ?? "" }] : []; });
});
