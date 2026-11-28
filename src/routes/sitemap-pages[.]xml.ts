import { createFileRoute } from "@tanstack/react-router";
import { SITEMAP_PAGE_PATHS, pageSitemapEntries, urlSetXml } from "@/lib/sitemap-content";

const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
};

export const Route = createFileRoute("/sitemap-pages.xml")({
  server: {
    handlers: {
      GET: () => new Response(urlSetXml(pageSitemapEntries(SITEMAP_PAGE_PATHS)), { headers: XML_HEADERS }),
    },
  },
});
