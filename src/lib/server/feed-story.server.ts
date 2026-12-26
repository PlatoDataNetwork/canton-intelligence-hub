import { publicDb } from "@/lib/server/public-db";
import { FOLDED_TITLE, SLUG_SEARCH_LIMIT, feedSlug, slugPattern, slugSearchComplete } from "@/lib/feed-slug";
import { hasArticleBody } from "@/lib/feed-publication";
import { socialSummary } from "@/lib/story-social-meta";

export type FeedStoryItem = { id: string; url: string; title: string | null; description: string | null; host: string | null; source_type: string; project_ids: unknown; published_at: string | null; fetched_at: string | null; meta: unknown };
export type FeedStoryResult =
  | { status: "ok"; item: FeedStoryItem; article: (Record<string, unknown> & { markdown: string }) | null }
  | { status: "missing" }
  | { status: "error" };

/** One public Signal Feed story by slug, with its stored article: shared by /api/public/feed-story and the story page's share tags. */
export async function findFeedStory(slug: string): Promise<FeedStoryResult> {
  const db = publicDb();
  let id: string | null = null;
  // Narrow by all of the slug's words in order. That search is complete for titles in plain text, so when it
  // comes back short the only rows left to check are titles with folded characters; every row is scanned only
  // when the search failed or was too wide to trust.
  const { data: hits, error: searchError } = await db.from("feed_items").select("id,title").ilike("title", slugPattern(slug)).order("id").limit(SLUG_SEARCH_LIMIT);
  id = hits?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
  const complete = !searchError && !!hits && slugSearchComplete(slug, hits.length);
  for (let offset = 0; !id; offset += 1000) {
    const rows = db.from("feed_items").select("id,title");
    const { data, error } = await (complete ? rows.filter("title", "match", FOLDED_TITLE) : rows).order("id").range(offset, offset + 999);
    if (error) return { status: "error" };
    id = data?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
    if (!data || data.length < 1000) break;
  }
  if (!id) return { status: "missing" };
  const { data: item, error: itemError } = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").eq("id", id).maybeSingle();
  // A failed read is not a missing story: the story page must keep answering 200 through an outage.
  if (itemError) return { status: "error" };
  if (!item) return { status: "missing" };
  let article: (Record<string, unknown> & { markdown: string }) | null = null;
  if (item.source_type !== "github") {
    const { data, error } = await db.rpc("get_feed_article", { _url: item.url });
    if (error) return { status: "error" };
    if (!hasArticleBody(data)) return { status: "missing" };
    article = data;
  }
  return { status: "ok", item: item as FeedStoryItem, article };
}

export type FeedStoryShare =
  | { status: "ok"; title: string; summary: string; image: string | null }
  | { status: "missing" }
  | { status: "error" };

/** Longest the story page waits for its lookup; a slower one counts as failed, never as missing. */
export const SHARE_TIMEOUT_MS = 8000;

/** Link-preview fields for a story. "missing" only when the whole lookup worked and found no public story;
    a failed, thrown or slow lookup is "error", so the page keeps status 200 through an outage. */
export async function feedStoryShare(slug: string, find: (slug: string) => Promise<FeedStoryResult> = findFeedStory, ms = SHARE_TIMEOUT_MS): Promise<FeedStoryShare> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), ms); });
  const r = await Promise.race([find(slug).catch(() => null), late]);
  clearTimeout(timer);
  if (!r || r.status === "error") return { status: "error" };
  if (r.status === "missing") return { status: "missing" };
  const title = String(r.item.title ?? "").trim();
  if (!title) return { status: "error" };
  const meta = (r.item.meta ?? {}) as Record<string, unknown>;
  const image = typeof meta["image"] === "string" ? (meta["image"] as string) : null;
  return { status: "ok", title, summary: socialSummary(r.item.description), image };
}
