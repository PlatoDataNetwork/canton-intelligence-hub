import { createFileRoute } from "@tanstack/react-router";
import { apiJson, preflight } from "@/lib/public-api/core";
import { API_V2_VERSION, SNAPSHOT_AT, snapshotFreshness } from "@/lib/public-api/data";

export const Route = createFileRoute("/api/public/v2/health")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: async ({ request }) => {
        const now = Math.floor(Date.now() / 30000) * 30000;
        return apiJson(request, { ok: true, api_version: API_V2_VERSION, snapshot_at: SNAPSHOT_AT, ...snapshotFreshness(now), time: new Date(now).toISOString() }, { "Cache-Control": "public, max-age=30, s-maxage=30, stale-while-revalidate=300" });
      },
    },
  },
});