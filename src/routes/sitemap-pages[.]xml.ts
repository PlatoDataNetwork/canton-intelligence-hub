import { createFileRoute } from "@tanstack/react-router";
import { SITEMAP_PAGE_PATHS, XML_HEADERS, pageSitemapEntries, sitemapLang, urlSetXml } from "@/lib/sitemap-content";
import { SITE_EXTRA_PAGE_ENTRIES } from "@/site/sitemap-site";

/* SHARED FILE: identical in every site's repo. Extra pages come from src/site/sitemap-site.ts. */
export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const lang = sitemapLang(new URL(request.url));
        if (lang === null) return new Response("Sitemap not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
        const entries = [...pageSitemapEntries(SITEMAP_PAGE_PATHS), ...SITE_EXTRA_PAGE_ENTRIES];
        return new Response(urlSetXml(entries, {}, { lang }), { headers: XML_HEADERS });
      },
    },
  },
});
