import { createFileRoute } from "@tanstack/react-router";
import registry from "../../public/canton/data/registry.json";
import { urlSetXml } from "@/lib/sitemap-content";

const PATHS = (registry as { projects: { id: string }[] }).projects
  .map((p) => `/registry/${encodeURIComponent(p.id)}`);

export const Route = createFileRoute("/sitemap-registry.xml")({
  server: {
    handlers: {
      GET: () => new Response(urlSetXml(PATHS, { changefreq: "weekly", priority: 0.7 }), {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
        },
      }),
    },
  },
});
