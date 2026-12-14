import { createFileRoute } from "@tanstack/react-router";
import { SITEMAP_PAGE_PATHS, XML_HEADERS, pageSitemapEntries, sitemapLang, urlSetXml } from "@/lib/sitemap-content";
import { PRICED_ASSETS } from "@/research/cip-basket";
import { RESEARCH_SITEMAP_ENTRIES } from "@/lib/sitemap-research";

// Constituent price pages are linked from the CIPX tape and Constituents tab.
const ASSET_PATHS = PRICED_ASSETS.map((a) => `/asset/${encodeURIComponent(a.id)}`);

export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const lang = sitemapLang(new URL(request.url));
        if (lang === null) return new Response("Sitemap not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
        const entries = [...pageSitemapEntries(SITEMAP_PAGE_PATHS), ...RESEARCH_SITEMAP_ENTRIES, ...ASSET_PATHS.map((path) => ({ path, changefreq: "daily", priority: 0.5 }))];
        return new Response(urlSetXml(entries, {}, { lang }), { headers: XML_HEADERS });
      },
    },
  },
});
