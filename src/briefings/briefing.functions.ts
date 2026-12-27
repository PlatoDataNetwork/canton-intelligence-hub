import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { COMPANIES, STORY_ROWS, briefingRows, buildBriefing, feedStories, findCompany, type BriefingRow, type Briefing, type FeedRow, type Github, type RegistryData, type Story } from "./build";

const registry = async () => (await import("../../public/canton/data/registry.json")).default as unknown as RegistryData;

async function githubOf(id: string): Promise<Github | null> {
  const [d, live] = await Promise.all([import("@/lib/public-api/data"), import("@/lib/public-api/live-snapshot.server")]);
  const p = d.findProject(id); if (!p) return null;
  await live.refreshGithub(d.projectOwners(p));
  const rows = d.projectRepos(p).filter((x) => x.repos), first = rows[0]; if (!first) return null;
  const last = (f: (x: (typeof rows)[number]) => string | null) => rows.map((x) => f(x) ?? "").sort().at(-1) || null;
  return { accounts: rows.length, repos: rows.reduce((n, x) => n + (x.repos ?? 0), 0), stars: rows.reduce((n, x) => n + (x.stars ?? 0), 0), lastPush: last((x) => x.last_push), observedAt: last((x) => x.observed_at), url: first.url };
}

const STORY_COLUMNS = "title,url,host,published_at";
async function storiesOf(id: string, name: string): Promise<Story[]> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.from("feed_items").select(STORY_COLUMNS).in("source_type", ["web", "muse"]).contains("project_ids", [id])
    .not("published_at", "is", null).order("published_at", { ascending: false }).limit(STORY_ROWS);
  if (error) throw new Error("stories unavailable");
  return feedStories(data ?? [], { id, name });
}

/** One read for every card: the newest stored stories that tag any of the 100 companies. */
async function recentStories(): Promise<FeedRow[]> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.from("feed_items").select(`${STORY_COLUMNS},project_ids`).in("source_type", ["web", "muse"]).overlaps("project_ids", COMPANIES.map((c) => c.id))
    .not("published_at", "is", null).order("published_at", { ascending: false }).limit(1000);
  if (error) throw new Error("stories unavailable");
  return data ?? [];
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

/** The index cards. Shared caches and the browser keep the reply for ten minutes; a reply without stories is not kept, so it recovers on the next visit. */
export const listBriefings = createServerFn({ method: "GET" }).handler(async (): Promise<BriefingRow[]> => {
  const r = await registry(), feed = await quiet<FeedRow[] | null>("stories", recentStories(), null);
  if (feed) { const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server"); if (new URL(getRequest().url).pathname.startsWith("/_serverFn")) setResponseHeader("Cache-Control", "public, max-age=600, s-maxage=600"); }
  return briefingRows(r, feed ?? []);
});
