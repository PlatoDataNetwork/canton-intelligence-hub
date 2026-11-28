import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { feedSitemapCount } from "@/lib/sitemap-feed.server";
import { feedSitemapChildPaths, sitemapIndexXml } from "@/lib/sitemap-content";

let lastCount: number | null = null;
/** Answer within ~3s so crawlers with short timeouts never see a hang; fall back to the last known count. */
async function storyCount(): Promise<number> {
  const live = feedSitemapCount(publicDb()).then((n) => { lastCount = n; return n; });
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 3000));
  const n = await Promise.race([live, timeout]);
  if (n != null) return n;
  if (lastCount != null) return lastCount;
  return live;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const count = await storyCount();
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
