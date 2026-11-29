import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/* Daily scheduled pull of all Analytics data into the saved snapshot. */
export const Route = createFileRoute("/api/public/analytics-sync")({
  server: { handlers: {
    POST: async ({ request }) => {
      const denied = await authenticateCronRequest(request);
      if (denied) return denied;
      try {
        const { refreshAnalyticsSnapshot } = await import("@/seo/botric-snapshot.server");
        const result = await refreshAnalyticsSnapshot();
        console.info("Analytics daily refresh", JSON.stringify(result));
        return Response.json(result, { headers: { "Cache-Control": "no-store" } });
      } catch (error) {
        console.error("Analytics daily refresh failed", error instanceof Error ? error.message : "Unknown error");
        return Response.json({ error: "Analytics refresh failed; the last saved data remains available." }, { status: 502 });
      }
    },
    GET: async () => Response.json({ error: "Use authenticated POST." }, { status: 405, headers: { Allow: "POST" } }),
  } },
});
