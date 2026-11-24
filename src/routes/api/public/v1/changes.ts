import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { publicDb } from "@/lib/server/public-db";

// Live change feed: Signal Feed items fetched after `since` (ISO time), newest last, cursor-friendly.
export const Route = createFileRoute("/api/public/v1/changes")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(async ({ url }) => {
        const raw = url.searchParams.get("since") ?? new Date(Date.now() - 86400000).toISOString();
        const since = new Date(raw);
        if (Number.isNaN(since.getTime())) return apiError(400, "bad_since", "since must be an ISO-8601 timestamp.");
        const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 100));
        const { data, error } = await publicDb()
          .from("feed_items")
          .select("id,title,source_type,url,host,project_ids,published_at,fetched_at")
          .gt("fetched_at", since.toISOString())
          .order("fetched_at", { ascending: true })
          .limit(limit);
        if (error) return apiError(502, "upstream_error", "Change feed is unavailable right now.");
        const rows = (data ?? []).map((r) => ({ ...r, change_type: "signal" }));
        return { since: since.toISOString(), next_since: rows.at(-1)?.fetched_at ?? null, data: rows };
      }),
    },
  },
});
