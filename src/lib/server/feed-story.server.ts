import { publicDb } from "@/lib/server/public-db";
import { feedSlug } from "@/lib/feed-slug";
import { hasArticleBody } from "@/lib/feed-publication";

export type FeedStoryItem = { id: string; url: string; title: string | null; description: string | null; host: string | null; source_type: string; project_ids: unknown; published_at: string | null; fetched_at: string | null; meta: unknown };
export type FeedStoryResult =
  | { status: "ok"; item: FeedStoryItem; article: (Record<string, unknown> & { markdown: string }) | null }
  | { status: "missing" }
  | { status: "error" };

/** One public Signal Feed story by slug, with its stored article: shared by /api/public/feed-story and the story page's share tags. */
export async function findFeedStory(slug: string): Promise<FeedStoryResult> {
  const db = publicDb();
  let id: string | null = null;
  // Narrow by the slug's words in order first, then fall back to scanning every row.
  const words = slug.split("-").filter((w) => w && w !== "and").slice(0, 8);
  const { data: hits } = await db.from("feed_items").select("id,title").ilike("title", "%" + words.join("%") + "%").limit(50);
  id = hits?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
  for (let offset = 0; !id; offset += 1000) {
    const { data, error } = await db.from("feed_items").select("id,title").order("id").range(offset, offset + 999);
    if (error) return { status: "error" };
    id = data?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
    if (!data || data.length < 1000) break;
  }
  if (!id) return { status: "missing" };
  const { data: item } = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").eq("id", id).maybeSingle();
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
