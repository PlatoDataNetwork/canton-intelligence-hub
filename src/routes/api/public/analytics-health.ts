import { createFileRoute } from "@tanstack/react-router";

/* Public, data-free health probe. It confirms that this deployment contains the
   Vercel Analytics forwarding fix and can actually retrieve a fresh data bundle. */
export const Route = createFileRoute("/api/public/analytics-health")({
  server: {
    handlers: {
      GET: async () => {
        const { ANALYTICS_FIX_ID } = await import("@/seo/analytics-health");
        const headers = { "Cache-Control": "no-store, no-transform" };
        try {
          const { readAnalytics } = await import("@/seo/botric-snapshot.server");
          const data = await readAnalytics();
          return Response.json({
            service: "canton-analytics",
            fix: ANALYTICS_FIX_ID,
            active: true,
            dataFetchedAt: data.fetchedAt,
          }, { headers });
        } catch (error) {
          console.error("Analytics deployment health check failed", error);
          return Response.json({
            service: "canton-analytics",
            fix: ANALYTICS_FIX_ID,
            active: false,
            dataFetchedAt: null,
          }, { status: 503, headers });
        }
      },
    },
  },
});
