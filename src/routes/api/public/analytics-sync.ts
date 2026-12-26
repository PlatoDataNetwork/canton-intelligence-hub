import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/* Daily scheduled pull of all Analytics data into the saved snapshot. */
export const Route = createFileRoute("/api/public/analytics-sync")({
  server: { handlers: {
    POST: async ({ request }) => {
      const denied = await authenticateCronRequest(request);
      if (denied) return denied;
      /* The scheduler hangs up after about five seconds and the full pull can take
         longer, so the pull runs after the reply; a cut-off call must not lose the day. */
      const pull = async () => {
        try {
          const { refreshAnalyticsSnapshot } = await import("@/seo/botric-snapshot.server");
          const result = await refreshAnalyticsSnapshot();
          console.info("Analytics daily refresh", JSON.stringify(result));
          return result;
        } catch (error) {
          console.error("Analytics daily refresh failed", error instanceof Error ? error.message : "Unknown error");
          return { error: "Analytics refresh failed; the last saved data remains available." };
        }
      };
      const { runInBackground } = await import("@/lib/server/background");
      const result = await runInBackground(pull);
      const started = "background" in result;
      return Response.json(started ? { started: true } : result, { status: started ? 202 : "error" in result ? 502 : 200, headers: { "Cache-Control": "no-store" } });
    },
    GET: async () => Response.json({ error: "Use authenticated POST." }, { status: 405, headers: { Allow: "POST" } }),
  } },
});
