import { createFileRoute } from "@tanstack/react-router";
import SNAPSHOT from "@/lib/published-intel-snapshot";
import { feedSlug } from "@/lib/feed-slug";

// Visitor-facing host (see project memory: links stay on canton.w3ai.io).
const BASE_URL = "https://canton.w3ai.io";

// Public, indexable pages. Add new public pages here.
const PATHS = [
  "/", "/video", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/api-docs", "/signal", "/blog",
  "/overview", "/registry", "/research", "/showcase", "/whitepapers",
  "/calendar", "/backtest", "/search", "/social", "/rewards", "/index", "/developers", "/validators", "/api",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const pages = [...new Set(PATHS)].map((p) => `<url><loc>${BASE_URL}${p === "/" ? "/" : p}</loc></url>`);
        // Every ready (rewritten) Intelligence story, at its /feed/<slug> address.
        // Built-in list plus every live story that has a ready article (live rows come from the public feed).
        const titles = (SNAPSHOT as { title: string }[]).map((s) => s.title || "");
        const live = await fetch(new URL("/api/public/feed-items", request.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`feed ${r.status}`)))).catch(() => ({ items: [] }));
        for (const i of (live.items ?? []) as { title: string | null }[]) titles.push(i.title || "");
        const stories = [...new Set(titles.map((t) => feedSlug(t)).filter(Boolean))].map((slug) => `<url><loc>${BASE_URL}/feed/${slug}</loc></url>`);
        const urls = [...pages, ...stories].join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } },
        );
      },
    },
  },
});
