import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { articleSyncPage, parseArticleSyncQuery, type ArticleSyncRow } from "@/lib/public-api/feed-sync";
import { publicDb } from "@/lib/server/public-db";

// Completed stored rewrites only. The SQL reader applies the same publication rules as /signals.
export const Route = createFileRoute("/api/public/v2/signals/articles/sync")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(async ({ url }) => {
        const parsed = parseArticleSyncQuery(url);
        if ("error" in parsed) return apiError(400, "bad_request", parsed.error ?? "Invalid article sync cursor.");
        const options = parsed.value;
        const { data, error } = await publicDb().rpc("feed_articles_sync", {
          _since: options.since,
          _after: options.after ?? null,
          _limit: options.limit + 1,
        });
        if (error) return apiError(502, "upstream_error", "Feed article mirror data is unavailable right now.");
        return articleSyncPage((data ?? []) as ArticleSyncRow[], options.limit);
      }),
    },
  },
});
