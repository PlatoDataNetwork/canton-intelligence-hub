import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { feedSitemapPage } from "@/lib/sitemap-feed.server";

const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
};

// The original feed sitemap address serves the first 1,000-story group.
export const Route = createFileRoute("/sitemap-feed.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const pageParam = new URL(request.url).searchParams.get("page") || "1";
        if (!/^[1-9]\d*$/.test(pageParam)) {
          return new Response("Sitemap page not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
        }
        try {
          return new Response(await feedSitemapPage(publicDb(), Number(pageParam)), { headers: XML_HEADERS });
        } catch (error) {
          const missing = error instanceof RangeError;
          return new Response(missing ? "Sitemap page not found." : "Feed sitemap is temporarily unavailable.", {
            status: missing ? 404 : 502,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
