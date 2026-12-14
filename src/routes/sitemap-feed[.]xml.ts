import { createFileRoute } from "@tanstack/react-router";

/* The old numbered story sitemaps were replaced by /sitemap-signals.xml and /sitemap-activity.xml;
   the index lists them all. */
export const Route = createFileRoute("/sitemap-feed.xml")({
  server: {
    handlers: {
      GET: () => new Response(null, { status: 301, headers: { Location: "https://canton.w3ai.io/sitemap.xml", "Cache-Control": "public, max-age=86400" } }),
    },
  },
});
