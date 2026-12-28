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
          // Hosts without backend credentials confirm that the main host can read the data; only its date comes back.
          let data: { fetchedAt: string };
          if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
            const { readAnalytics } = await import("@/seo/botric-snapshot.server");
            data = await readAnalytics();
          } else {
            const { ADMIN_UPSTREAM } = await import("@/admin/admin.server");
            const { isCurrentAnalyticsHealth } = await import("@/seo/analytics-health");
            const upstream: unknown = await (await fetch(`${ADMIN_UPSTREAM}/api/public/analytics-health`, { redirect: "manual", signal: AbortSignal.timeout(7_000) })).json();
            if (!isCurrentAnalyticsHealth(upstream) || !upstream.dataFetchedAt) throw new Error("The main host reports no analytics data");
            data = { fetchedAt: upstream.dataFetchedAt };
          }
          return Response.json({
            service: "canton-analytics",
            fix: ANALYTICS_FIX_ID,
            active: true,
            dataFetchedAt: data.fetchedAt,
          }, { headers });
        } catch (error) {
          console.error("Analytics deployment health check failed", error instanceof Error ? error.message : "unknown");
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
