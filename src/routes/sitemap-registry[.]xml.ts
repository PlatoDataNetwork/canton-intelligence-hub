import { createFileRoute } from "@tanstack/react-router";
import { XML_HEADERS, sitemapLang, urlSetXml } from "@/lib/sitemap-content";
import { SITE_REGISTRY_PATHS } from "@/site/sitemap-site";

/* SHARED FILE: identical in every site's repo. The project list comes from src/site/sitemap-site.ts. */
export const Route = createFileRoute("/sitemap-registry.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const lang = sitemapLang(new URL(request.url));
        if (lang === null) return new Response("Sitemap not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
        return new Response(urlSetXml(SITE_REGISTRY_PATHS, { changefreq: "weekly", priority: 0.7 }, { lang }), { headers: XML_HEADERS });
      },
    },
  },
});
