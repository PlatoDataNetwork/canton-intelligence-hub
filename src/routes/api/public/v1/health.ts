import { createFileRoute } from "@tanstack/react-router";
import { CORS, preflight } from "@/lib/public-api/core";
import { API_VERSION, SNAPSHOT_AT } from "@/lib/public-api/data";

// Open health check — no key needed so monitors can poll it.
export const Route = createFileRoute("/api/public/v1/health")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: async () => Response.json({ ok: true, api_version: API_VERSION, snapshot_at: SNAPSHOT_AT, time: new Date().toISOString() }, { headers: CORS }),
    },
  },
});
