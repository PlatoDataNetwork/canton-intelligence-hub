import { createFileRoute } from "@tanstack/react-router";
import registry from "../../public/canton/data/registry.json";
import { XML_HEADERS, sitemapLang, urlSetXml } from "@/lib/sitemap-content";

const PATHS = (registry as { projects: { id: string }[] }).projects
  .map((p) => `/registry/${encodeURIComponent(p.id)}`);

export const Route = createFileRoute("/sitemap-registry.xml")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const lang = sitemapLang(new URL(request.url));
        if (lang === null) return new Response("Sitemap not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
        return new Response(urlSetXml(PATHS, { changefreq: "weekly", priority: 0.7 }, { lang }), { headers: XML_HEADERS });
      },
    },
  },
});
