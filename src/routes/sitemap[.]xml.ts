import { createFileRoute } from "@tanstack/react-router";
import { SITE_LIST_GITHUB_ACTIVITY } from "@/site/site.config";
import { signalsDb } from "@/site/signals-db";
import { activityFileDates, signalsFileDates } from "@/lib/sitemap-signals.server";
import { XML_HEADERS, sitemapIndexEntries, sitemapIndexXml } from "@/lib/sitemap-content";

/* SHARED FILE: identical in every site's repo. */
/* The sitemap index: pages, registry, editorial signals and, where the site lists it, GitHub activity; one set per enabled language. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const db = signalsDb();
          const [signals, activity] = await Promise.all([signalsFileDates(db), SITE_LIST_GITHUB_ACTIVITY ? activityFileDates(db) : []]);
          return new Response(sitemapIndexXml(sitemapIndexEntries(signals, activity)), { headers: XML_HEADERS });
        } catch {
          return new Response("Sitemap index is temporarily unavailable.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
