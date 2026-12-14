import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { feedSlug } from "@/lib/feed-slug";

const SITE = "https://canton.w3ai.io";
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

/** Latest 50 Signal Feed articles (no GitHub activity) as RSS 2.0 for readers and AI crawlers. */
export const Route = createFileRoute("/rss.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data, error } = await publicDb().from("feed_items").select("title,description,published_at,source_type")
          .neq("source_type", "github").not("published_at", "is", null)
          .order("published_at", { ascending: false }).limit(50);
        if (error) return new Response("Feed temporarily unavailable.", { status: 502, headers: { "Cache-Control": "no-store" } });
        const items = (data ?? []).filter((r) => r.title?.trim()).map((r) => {
          const link = `${SITE}/signals/${feedSlug(r.title)}`;
          return `<item><title>${esc(r.title)}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>${r.published_at ? `<pubDate>${new Date(r.published_at).toUTCString()}</pubDate>` : ""}${r.description ? `<description>${esc(r.description)}</description>` : ""}</item>`;
        }).join("");
        const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Canton Signals — Signal Feed</title><link>${SITE}/</link><atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/><description>Sourced Canton Network news and Infiniti Briefings from Canton Signals, published by Infiniti Markets LLC.</description><language>en</language>${items}</channel></rss>`;
        return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900, s-maxage=900, stale-while-revalidate=3600" } });
      },
    },
  },
});
