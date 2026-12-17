import { describe, expect, it } from "vitest";
import { parseFeedPage, feedPage, feedCacheKey, FEED_CACHE_CONTROL } from "./feed-page";
import { apiJson } from "./core";
describe("bounded anonymous feed", () => {
  it("defaults to 50 and caps requested pages at 100", () => {
    const parsed = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items"));
    expect(parsed.success && parsed.data.limit).toBe(50);
    expect(parsed.success && parsed.data.all).toBe("0");
    expect(parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?limit=101")).success).toBe(false);
  });
  it("returns bounded published rows and a next-page marker without skipping the lookahead row", () => {
    expect(feedPage([1, 2, 3], 2, 1, n => n !== 2)).toEqual({ items: [1], page: 1, limit: 2, next_page: 2 });
    expect(feedPage([3], 2, 2, () => true)).toEqual({ items: [3], page: 2, limit: 2, next_page: null });
  });
  it("keeps whole-archive reads behind explicit all=1", () => {
    const parsed = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?all=1"));
    expect(parsed.success && parsed.data.all).toBe("1");
  });
  it("does not duplicate whole archives for arbitrary pagination parameters", () => {
    const first = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?all=1&page=1"));
    const second = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?all=1&page=999&limit=100"));
    if (!first.success || !second.success) throw new Error("Invalid fixture");
    expect(feedCacheKey(first.data)).toBe(feedCacheKey(second.data));
  });
  it("keeps compact Signals archives separate from full-object archive cache entries", () => {
    const full = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?all=1"));
    const compact = parseFeedPage(new URL("https://canton.w3ai.io/api/public/feed-items?all=1&compact=1"));
    if (!full.success || !compact.success) throw new Error("Invalid fixture");
    expect(feedCacheKey(full.data)).not.toBe(feedCacheKey(compact.data));
  });
  it("buffers cacheable feed JSON and returns 304 for the matching ETag", async () => {
    const request = new Request("https://canton.w3ai.io/api/public/feed-items");
    const body = { items: [{ id: "real-shaped-row" }], next_page: 2 };
    const response = await apiJson(request, body, { "Cache-Control": FEED_CACHE_CONTROL });
    expect(response.headers.get("cache-control")).toContain("s-maxage=30");
    expect(Number(response.headers.get("content-length"))).toBe(new TextEncoder().encode(await response.text()).byteLength);
    const cached = await apiJson(new Request(request.url, { headers: { "if-none-match": response.headers.get("etag") ?? "" } }), body, { "Cache-Control": FEED_CACHE_CONTROL });
    expect(cached.status).toBe(304);
  });
});
