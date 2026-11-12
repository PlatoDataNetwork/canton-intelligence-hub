/* Muse briefings: pulled verbatim from the Muse GitHub repo's JSON Feed and stored
   in feed_items + feed_articles (status ok) so they are never AI-rewritten. */
export const MUSE_FEED_URL = "https://raw.githubusercontent.com/PlatoDataNetwork/canton-infiniti-feed/main/feed.json";
export const MUSE_REPO = "https://github.com/PlatoDataNetwork/canton-infiniti-feed";

type MuseItem = { id?: string; slug?: string; url?: string; title?: string; content_text?: string; body?: string; date_published?: string; published?: string; date_modified?: string; tags?: string[]; image?: string | null; image_url?: string | null; kind?: string; authors?: { name?: string }[] };

export function museRows(feed: { items?: MuseItem[] }, hashId: (s: string) => string) {
  const items = (feed.items ?? []).filter((i) => i.url?.startsWith("https://") && i.title);
  return items.map((i) => {
    const markdown = String(i.content_text || i.body || "").trim();
    const published = i.date_published || i.published || null;
    const desc = markdown.replace(/\*\*/g, "").replace(/\s+/g, " ").slice(0, 400);
    return {
      item: { id: hashId("muse:" + (i.id || i.url)), url: i.url!, title: i.title!, description: desc, host: "canton.w3ai.io", source_type: "muse", project_ids: ["canton-network"], published_at: published && Date.parse(published) ? new Date(published).toISOString() : null, meta: { muse: true, slug: i.slug, kind: i.kind, tags: i.tags ?? [], image: i.image_url || i.image || null, repo: MUSE_REPO } },
      article: { url: i.url!, status: "ok", error: null, attempts: 1, article: { title: i.title, description: desc, language: "en", sourceUrl: i.url, statusCode: 200, publishedTime: published ?? "", modifiedTime: i.date_modified ?? "", author: i.authors?.[0]?.name ?? "Infiniti Signals", markdown, truncated: false, rewritten: false, muse: true } },
    };
  });
}

export async function syncMuse(db: any, hashId: (s: string) => string) {
  const res = await fetch(MUSE_FEED_URL + "?t=" + Date.now(), { headers: { "User-Agent": "canton-signal-feed" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Muse feed [${res.status}]`);
  const rows = museRows(await res.json(), hashId);
  if (!rows.length) return 0;
  const a = await db.from("feed_items").upsert(rows.map((r) => r.item), { onConflict: "id" });
  if (a.error) throw a.error;
  const b = await db.from("feed_articles").upsert(rows.map((r) => r.article), { onConflict: "url" });
  if (b.error) throw b.error;
  return rows.length;
}
