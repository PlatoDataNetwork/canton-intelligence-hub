import { describe, expect, it } from "vitest";
import { FEED_SYNC_COLUMNS, FEED_SYNC_EPOCH, articleSyncPage, feedSyncCursorFilter, feedSyncPage, parseArticleSyncQuery, parseFeedSyncQuery } from "./feed-sync";

const parse = (query = "") => parseFeedSyncQuery(new URL(`https://example.test/api/public/v2/signals/sync${query}`));

describe("feed mirror sync query", () => {
  it("starts a bounded full copy when no cursor is supplied", () => {
    expect(parse().value).toEqual({ since: FEED_SYNC_EPOCH, limit: 500 });
    expect(feedSyncCursorFilter({ since: FEED_SYNC_EPOCH })).toBeNull();
  });

  it("accepts a stable timestamp-plus-id cursor and up to 1000 rows", () => {
    const since = "2026-12-01T15:40:00+00:00";
    const result = parse(`?since=${encodeURIComponent(since)}&after=gh%3Aabc_123&limit=1000`);
    expect(result.value).toEqual({ since, after: "gh:abc_123", limit: 1000 });
    expect(feedSyncCursorFilter({ since, after: "gh:abc_123" })).toBe(
      "updated_at.gt.2026-12-01T15:40:00+00:00,and(updated_at.eq.2026-12-01T15:40:00+00:00,id.gt.gh:abc_123)",
    );
  });

  it("rejects invalid timestamps, unsafe ids and oversized batches", () => {
    expect(parse("?since=yesterday").error).toContain("since");
    expect(parse("?after=bad,id").error).toContain("after");
    expect(parse("?limit=1001").error).toContain("limit");
    expect(parse("?limit=0").error).toContain("limit");
  });

  it("returns the last emitted row as the next cursor and detects another page", () => {
    const rows = [
      { id: "a", updated_at: "2026-12-01T15:40:00+00:00" },
      { id: "b", updated_at: "2026-12-01T15:40:00+00:00" },
      { id: "c", updated_at: "2026-12-01T15:41:00+00:00" },
    ];
    expect(feedSyncPage(rows, 2)).toEqual({
      data: rows.slice(0, 2),
      has_more: true,
      next_cursor: { since: "2026-12-01T15:40:00+00:00", after: "b" },
    });
    expect(feedSyncPage(rows.slice(0, 1), 2).has_more).toBe(false);
    expect(feedSyncPage([], 2).next_cursor).toBeNull();
  });

  it("returns every feed_items column needed for an exact local row copy", () => {
    for (const column of ["id", "url", "title", "description", "host", "source_type", "project_ids", "published_at", "fetched_at", "meta", "updated_at"]) {
      expect(FEED_SYNC_COLUMNS.split(",")).toContain(column);
    }
  });

  it("accepts a complete source URL as the article cursor without placing it in a filter expression", () => {
    const since = "2026-12-01T15:40:00+00:00";
    const after = "https://example.test/story?id=42&lang=en";
    const result = parseArticleSyncQuery(new URL(`https://x.test/?since=${encodeURIComponent(since)}&after=${encodeURIComponent(after)}&limit=750`));
    expect(result.value).toEqual({ since, after, limit: 750 });
  });

  it("continues article batches by source URL", () => {
    const rows = [
      { url: "https://example.test/a", updated_at: "2026-12-01T15:40:00+00:00" },
      { url: "https://example.test/b", updated_at: "2026-12-01T15:41:00+00:00" },
      { url: "https://example.test/c", updated_at: "2026-12-01T15:42:00+00:00" },
    ];
    expect(articleSyncPage(rows, 2)).toEqual({
      data: rows.slice(0, 2),
      has_more: true,
      next_cursor: { since: "2026-12-01T15:41:00+00:00", after: "https://example.test/b" },
    });
  });
});
