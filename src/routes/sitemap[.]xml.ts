import { createFileRoute } from "@tanstack/react-router";
import SNAPSHOT from "@/data/intel-snapshot.json";
import { feedSlug } from "@/lib/feed-slug";

// Visitor-facing host (see project memory: links stay on canton.w3ai.io).
const BASE_URL = "https://canton.w3ai.io";

// Public, indexable pages. Add new public pages here.
const PATHS = [
  "/", "/about", "/ecosystem", "/cip-index", "/research", "/community", "/disclaimer", "/api-docs", "/intelligence",
  "/app", "/app/registry", "/app/research", "/app/showcase", "/app/whitepapers",
  "/app/calendar", "/app/backtest", "/app/search",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const pages = PATHS.map((p) => `<url><loc>${BASE_URL}${p === "/" ? "/" : p}</loc></url>`);
        // Every ready (rewritten) Intelligence story, at its /intelligence/<slug> address.
        const stories = [...new Set((SNAPSHOT as { title: string }[]).map((s) => feedSlug(s.title || "")))].map((slug) => `<url><loc>${BASE_URL}/intelligence/${slug}</loc></url>`);
        const urls = [...pages, ...stories].join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } },
        );
      },
    },
  },
});
