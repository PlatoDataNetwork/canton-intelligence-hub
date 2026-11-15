import { createFileRoute } from "@tanstack/react-router";

// Visitor-facing host (see project memory: links stay on canton.w3ai.io).
const BASE_URL = "https://canton.w3ai.io";

// Public, indexable pages. Add new public pages here.
const PATHS = [
  "/", "/about", "/ecosystem", "/cip-index", "/research", "/community", "/disclaimer", "/api-docs",
  "/app", "/app/registry", "/app/research", "/app/spotlight", "/app/whitepapers",
  "/app/feed", "/app/calendar", "/app/backtest", "/app/search",
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const urls = PATHS.map((p) => `<url><loc>${BASE_URL}${p === "/" ? "/" : p}</loc></url>`).join("");
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
          { headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" } },
        );
      },
    },
  },
});
