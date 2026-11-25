import { createFileRoute } from "@tanstack/react-router";

/* Public, read-only Canton Index (CIX) built from public market prices. */
export const Route = createFileRoute("/api/public/canton-index")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=4, stale-while-revalidate=30" };
        try {
          const url = new URL(request.url);
          const { cantonIndex } = await import("@/research/canton-index.server");
          return Response.json(await cantonIndex(url.origin, url.searchParams.has("fresh")), { headers: h });
        } catch (e) {
          const { recordMarketMetrics } = await import("@/research/market-monitor.server");
          await recordMarketMetrics([{ metric: "index_response_failure", reason: "build_error", value: 0 }]);
          console.error("Canton Index failed: index_unavailable");
          return Response.json({ error: "Market prices could not be loaded. Try again in a minute." }, { status: 502, headers: h });
        }
      },
    },
  },
});
