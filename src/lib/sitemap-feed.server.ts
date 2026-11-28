import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { SITEMAP_BASE_URL, SITEMAP_PAGE_SIZE, feedSitemapEntries, urlSetXml } from "@/lib/sitemap-content";

type PublicClient = SupabaseClient<Database>;

const TTL_MS = 60 * 60 * 1000;
const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
};
const memoryCache = new Map<number, { body: string; at: number }>();
const pending = new Map<number, Promise<string>>();

export async function feedSitemapCount(db: PublicClient): Promise<number> {
  const { data, error } = await db.rpc("feed_sitemap_count");
  if (error) throw error;
  if (typeof data !== "number" || !Number.isSafeInteger(data) || data < 0) {
    throw new Error("Feed sitemap count returned an invalid response");
  }
  return data;
}

export async function feedSitemapPage(db: PublicClient, page: number): Promise<string> {
  if (!Number.isSafeInteger(page) || page < 1) throw new RangeError("Invalid sitemap page");

  const cached = memoryCache.get(page);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.body;

  const cacheKey = new Request(`${SITEMAP_BASE_URL}/sitemap-feed-v3.xml?page=${page}`);
  const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  if (edge) {
    const hit = await edge.match(cacheKey).catch(() => undefined);
    if (hit) {
      const body = await hit.text();
      memoryCache.set(page, { body, at: Date.now() });
      return body;
    }
  }

  const existing = pending.get(page);
  if (existing) return existing;

  const request = (async () => {
    const { data, error } = await db.rpc("feed_sitemap_page_dated", {
      _offset: (page - 1) * SITEMAP_PAGE_SIZE,
      _limit: SITEMAP_PAGE_SIZE,
    });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Feed sitemap page returned an invalid response");
    if (data.length === 0 && page > 1) throw new RangeError("Sitemap page is outside the archive");

    const body = urlSetXml(feedSitemapEntries(data));
    memoryCache.set(page, { body, at: Date.now() });
    if (edge) await edge.put(cacheKey, new Response(body, { headers: XML_HEADERS })).catch(() => {});
    return body;
  })().finally(() => { pending.delete(page); });
  pending.set(page, request);
  return request;
}
