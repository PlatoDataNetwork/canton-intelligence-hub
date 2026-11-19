import { createFileRoute } from "@tanstack/react-router";

import { CORS } from "@/lib/server/public-db";

// Public health check — the one route any monitor can call without credentials.
export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () =>
        Response.json({ ok: true, service: "canton-open-intelligence", time: new Date().toISOString() }, { headers: CORS }),
    },
  },
});
