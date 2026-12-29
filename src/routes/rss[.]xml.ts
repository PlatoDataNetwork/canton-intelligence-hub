import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { feedSlug } from "@/lib/feed-slug";
import { openFeedSlugs, readyFeedUrls } from "@/lib/server/feed-story.server";

const SITE = "https://canton.w3ai.io";
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

const ITEMS = 50;
const BATCH = 100;
const MAX_BATCHES = 10;
type Item = { url: string; title: string; description: string | null; published_at: string | null };

/** The newest stories whose page opens with a full article, one per address. Throws when a read fails. */
async function openItems(): Promise<(Item & { slug: string })[]> {
  const out = new Map<string, Item & { slug: string }>();
  for (let from = 0, batch = 0; batch < MAX_BATCHES && out.size < ITEMS; batch++) {
    const { data, error } = await publicDb().from("feed_items").select("url,title,description,published_at")
      .neq("source_type", "github").not("published_at", "is", null)
      .order("published_at", { ascending: false }).order("id").range(from, from + BATCH - 1);
    if (error) throw error;
    if (!data?.length) break;
    from += data.length;
    const ready = await readyFeedUrls(data.map((r) => r.url));
    const rows = (data as Item[]).filter((r) => r.title?.trim() && ready.has(r.url)).map((r) => ({ ...r, slug: feedSlug(r.title) }));
    const open = await openFeedSlugs(rows.map((r) => r.slug));
    for (const r of rows) if (open.has(r.slug) && !out.has(r.slug)) out.set(r.slug, r);
  }
  return [...out.values()].slice(0, ITEMS);
}

/** Latest 50 published Signal Feed articles (no GitHub activity) as RSS 2.0 for readers and AI crawlers. */
export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        let rows: Awaited<ReturnType<typeof openItems>>;
        try {
          rows = await openItems();
        } catch (error) {
          console.error("RSS feed read failed", error);
          return new Response("Feed temporarily unavailable.", { status: 502, headers: { "Cache-Control": "no-store" } });
        }
        const items = rows.map((r) => {
          const link = `${SITE}/signals/${r.slug}`;
          return `<item><title>${esc(r.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>${r.published_at ? `<pubDate>${new Date(r.published_at).toUTCString()}</pubDate>` : ""}${r.description ? `<description>${esc(r.description)}</description>` : ""}</item>`;
        }).join("");
        const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Canton Signals — Signal Feed</title><link>${SITE}/</link><atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/><description>Sourced Canton Network news and Infiniti Briefings from Canton Signals, published by Infiniti Markets LLC.</description><language>en</language>${items}</channel></rss>`;
        return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900, stale-while-revalidate=3600" } });
      },
    },
  },
});
