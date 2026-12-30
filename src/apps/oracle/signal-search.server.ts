import { publicDb } from "@/lib/server/public-db";
import { readyFeedUrls } from "@/lib/server/feed-story.server";
import { GOVERNANCE_WORDS, isGovernanceStory } from "@/apps/governance/stories";
import type { SignalHit } from "./types";

const COLS = "id,url,title,description,host,source_type,published_at,meta";
type Row = { id: string; url: string; title: string | null; description: string | null; host: string | null; source_type: string; published_at: string | null; meta: unknown };

/** Plain words only: letters and digits, so nothing typed can change the database filter. */
export const searchWords = (q: string) => [...new Set(q.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]{2,40}/gu) ?? [])].slice(0, 6);

async function published(rows: Row[], limit: number): Promise<SignalHit[]> {
  const ready = await readyFeedUrls(rows.map((r) => r.url));
  const seen = new Set<string>();
  return rows.filter((r) => r.title && ready.has(r.url) && !seen.has(r.title) && seen.add(r.title)).slice(0, limit)
    .map((r) => ({ id: r.id, title: r.title!, description: (r.description ?? "").slice(0, 400), host: r.host ?? "", published_at: r.published_at }));
}
export async function searchSignals(words: string[]): Promise<SignalHit[]> {
  let q = publicDb().from("feed_items").select(COLS).neq("source_type", "github");
  for (const w of words) q = q.or(`title.ilike.%${w}%,description.ilike.%${w}%`);
  const { data, error } = await q.order("published_at", { ascending: false, nullsFirst: false }).order("id").limit(150);
  if (error) throw error;
  return published((data ?? []) as Row[], 100);
}
export async function governanceSignals(): Promise<SignalHit[]> {
  const { data, error } = await publicDb().from("feed_items").select(COLS).neq("source_type", "github").not("published_at", "is", null)
    .or(GOVERNANCE_WORDS.map((w) => `title.ilike.%${w}%`).join(",")).order("published_at", { ascending: false }).order("id").limit(400);
  if (error) throw error;
  return published(((data ?? []) as Row[]).filter(isGovernanceStory), 40);
}
