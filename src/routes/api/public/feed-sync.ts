import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/feed-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runFeedSync } = await import("@/research/feed-sync.server");
          const { runInBackground } = await import("@/lib/server/background");
          // The scheduler hangs up after about 4.5 seconds and GitHub reads need longer, so the run finishes after the
          // answer. Its result is saved as `lastReport` in the `main` state row.
          return Response.json(await runInBackground(() => runFeedSync()));
        } catch (error) {
          console.error(`Feed sync failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Feed sync failed" }, { status: 500 });
        }
      },
    },
  },
});
