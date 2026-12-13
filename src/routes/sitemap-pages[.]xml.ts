import { createFileRoute } from "@tanstack/react-router";
import { SITEMAP_PAGE_PATHS, pageSitemapEntries, urlSetXml } from "@/lib/sitemap-content";
import { PRICED_ASSETS } from "@/research/cip-basket";
import { RESEARCH_SITEMAP_ENTRIES } from "@/lib/sitemap-research";

// Constituent price pages are linked from the CIPX tape and Constituents tab.
const ASSET_PATHS = PRICED_ASSETS.map((a) => `/asset/${encodeURIComponent(a.id)}`);

const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
};

export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: () => new Response(urlSetXml([...pageSitemapEntries(SITEMAP_PAGE_PATHS), ...RESEARCH_SITEMAP_ENTRIES, ...ASSET_PATHS.map((path) => ({ path, changefreq: "daily", priority: 0.5 }))]), { headers: XML_HEADERS }),
    },
  },
});
