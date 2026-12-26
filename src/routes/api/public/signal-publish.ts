import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/* The quarter-hour publishing step: at most one new visible signal per 15-minute UTC slot, however often it is called. */
export const Route = createFileRoute("/api/public/signal-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runSignalPublish } = await import("@/research/signal-publish.server");
          // Detached request + request-owned background work: the scheduler's short
          // response window cannot abort the AI call or strand the slot's record.
          const { runInBackground } = await import("@/lib/server/background");
          return Response.json(await runInBackground(() => runSignalPublish(new Request(request.url))));
        } catch (error) {
          console.error(`Signal publish failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Signal publish failed" }, { status: 500 });
        }
      },
    },
  },
});
