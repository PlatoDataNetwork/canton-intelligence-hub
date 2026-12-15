import { createFileRoute } from "@tanstack/react-router";
import { SITE_URL } from "@/site/site.config";

/* SHARED FILE: identical in every site's repo.
   The old numbered story sitemaps were replaced by /sitemap-signals.xml and /sitemap-activity.xml;
   the index lists them all. */
export const Route = createFileRoute("/sitemap-feed.xml")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 301, headers: { Location: `${SITE_URL}/sitemap.xml`, "Cache-Control": "public, max-age=86400" } }),
    },
  },
});
