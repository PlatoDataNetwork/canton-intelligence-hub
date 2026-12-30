import { createFileRoute } from "@tanstack/react-router";

/* API usage figures for the signed-in /api-analytics page. The caller's session is checked on the server: without a valid one the answer is 401 and holds no data. */
export const Route = createFileRoute("/api/telemetry")({
  server: { handlers: { GET: async ({ request }) => (await import("@/apps/telemetry/telemetry.server")).handleTelemetry(request) } },
});
