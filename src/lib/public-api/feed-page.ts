import { z } from "zod";
const query = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  all: z.enum(["0", "1"]).default("0"),
  updates: z.enum(["0", "1"]).default("0"),
  count: z.enum(["0", "1"]).default("0"),
  compact: z.enum(["0", "1"]).default("0"),
});
export function parseFeedPage(url: URL) { return query.safeParse(Object.fromEntries(url.searchParams)); }
export function feedPage<T>(rows: T[], limit: number, page: number, publishable: (row: T) => boolean) {
  return { items: rows.slice(0, limit).filter(publishable), page, limit, next_page: rows.length > limit ? page + 1 : null };
}
export const FEED_CACHE_CONTROL = "public, max-age=30, s-maxage=30, stale-while-revalidate=300";

/** Compatibility archives ignore page/limit; never cache a full archive once per arbitrary query. */
export function feedCacheKey(options: z.infer<typeof query>) {
  return JSON.stringify(options.all === "1" || options.updates === "1" ? { all: options.all, updates: options.updates, count: options.count, compact: options.compact } : options);
}
