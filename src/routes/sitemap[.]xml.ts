import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { feedSitemapCount } from "@/lib/sitemap-feed.server";
import { feedSitemapChildPaths, sitemapIndexXml } from "@/lib/sitemap-content";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const count = await feedSitemapCount(publicDb());
          return new Response(sitemapIndexXml(feedSitemapChildPaths(count)), {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
            },
          });
        } catch {
          return new Response("Sitemap index is temporarily unavailable.", {
            status: 502,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
