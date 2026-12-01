import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { FEED_SYNC_COLUMNS, feedSyncCursorFilter, feedSyncPage, parseFeedSyncQuery, type FeedSyncRow } from "@/lib/public-api/feed-sync";
import { publicDb } from "@/lib/server/public-db";

// Exact, key-protected feed_items mirror reads. The timestamp + id cursor also captures edits to old rows.
export const Route = createFileRoute("/api/public/v2/signals/sync")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(async ({ url }) => {
        const parsed = parseFeedSyncQuery(url);
        if ("error" in parsed) return apiError(400, "bad_request", parsed.error ?? "Invalid sync cursor.");
        const options = parsed.value;
        let query = publicDb().from("feed_items").select(FEED_SYNC_COLUMNS);
        const cursorFilter = feedSyncCursorFilter(options);
        query = cursorFilter ? query.or(cursorFilter) : query.gte("updated_at", options.since);
        const { data, error } = await query
          .order("updated_at", { ascending: true })
          .order("id", { ascending: true })
          .limit(options.limit + 1);
        if (error) return apiError(502, "upstream_error", "Feed mirror data is unavailable right now.");
        return feedSyncPage((data ?? []) as FeedSyncRow[], options.limit);
      }),
    },
  },
});
