import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/* The Crypto Briefings step: at most one general crypto article per call and three per half hour, however often it is called. */
export const Route = createFileRoute("/api/public/crypto-briefings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runCryptoBriefing } = await import("@/intel/crypto-briefings.server");
          // Detached from the scheduler's short response window, like the quarter-hour publishing step.
          const { runInBackground } = await import("@/lib/server/background");
          return Response.json(await runInBackground(() => runCryptoBriefing(new Request(request.url))));
        } catch (error) {
          console.error(`Crypto briefings failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Crypto briefings failed" }, { status: 500 });
        }
      },
    },
  },
});
