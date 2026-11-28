import { createFileRoute } from "@tanstack/react-router";
import SNAPSHOT from "@/lib/published-intel-snapshot";
import { SITEMAP_BASE_URL, feedSitemapPaths, urlSetXml } from "@/lib/sitemap-content";

const TTL_MS = 60 * 60 * 1000;
const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
};
const CACHE_KEY = new Request(`${SITEMAP_BASE_URL}/sitemap-feed.xml`);

let memoryCache: { body: string; at: number } | undefined;
let pending: Promise<string> | undefined;

async function buildFeedSitemap(request: Request): Promise<string> {
  // Every ready (rewritten) Intelligence story, at its public /feed/<slug> address.
  const titles = (SNAPSHOT as { title: string }[]).map((story) => story.title || "");
  const response = await fetch(new URL("/api/public/feed-items", request.url), {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Feed sitemap source returned ${response.status}`);
  const live: unknown = await response.json();
  if (!live || typeof live !== "object" || !Array.isArray((live as { items?: unknown }).items)) {
    throw new Error("Feed sitemap source returned an invalid response");
  }
  for (const item of (live as { items: unknown[] }).items) {
    if (item && typeof item === "object" && typeof (item as { title?: unknown }).title === "string") {
      titles.push((item as { title: string }).title);
    }
  }
  return urlSetXml(feedSitemapPaths(titles));
}

async function loadFeedSitemap(request: Request): Promise<string> {
  if (memoryCache && Date.now() - memoryCache.at < TTL_MS) return memoryCache.body;

  const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (edge) {
    const hit = await edge.match(CACHE_KEY).catch(() => undefined);
    if (hit) {
      const body = await hit.text();
      memoryCache = { body, at: Date.now() };
      return body;
    }
  }

  if (!pending) {
    pending = (async () => {
      const body = await buildFeedSitemap(request);
      memoryCache = { body, at: Date.now() };
      if (edge) {
        await edge.put(CACHE_KEY, new Response(body, { headers: XML_HEADERS })).catch(() => {});
      }
      return body;
    })().finally(() => { pending = undefined; });
  }
  return pending;
}

export const Route = createFileRoute("/sitemap-feed.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          return new Response(await loadFeedSitemap(request), { headers: XML_HEADERS });
        } catch {
          // Never substitute a partial archive when the live publication check fails.
          return new Response("Feed sitemap is temporarily unavailable.", {
            status: 502,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
