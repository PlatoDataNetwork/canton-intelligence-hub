import { createFileRoute } from "@tanstack/react-router";
import { INDEXABLE_PATHS, RESEARCH_CATALOGS, SITE_URL, WHITEPAPER_SLUGS } from "@/lib/seo";

const ID = /^[a-z0-9][a-z0-9-]*$/i;
async function ids(origin: string, path: string, pick: (d: any) => unknown[]): Promise<string[]> {
  const r = await fetch(new URL(path, origin));
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return pick(await r.json()).map((x: any) => String(x?.id ?? "")).filter((id) => ID.test(id));
}

// Static pages plus inventories that already exist as published files (research, spotlights, white papers, registry).
// Feed stories rotate out of the live window, so they are not listed. No lastmod: no page-specific timestamps exist.
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        try {
          const research = (await Promise.all(RESEARCH_CATALOGS.map((c) => ids(origin, `/canton/research/${c}.json`, (d) => d)))).flat();
          const projects = await ids(origin, "/canton/data/registry.json", (d) => d.projects);
          const paths = [...INDEXABLE_PATHS, ...[...new Set(research)].map((i) => `/app/research/${i}`), ...WHITEPAPER_SLUGS.map((s) => `/app/whitepapers/${s}`), ...projects.map((i) => `/app/project/${i}`)];
          const urls = paths.map((p) => `<url><loc>${SITE_URL}${p}</loc></url>`).join("");
          return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`, { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } });
        } catch (e) {
          return new Response(`Sitemap inventory unavailable: ${(e as Error).message}`, { status: 503, headers: { "Content-Type": "text/plain" } });
        }
      },
    },
  },
});
