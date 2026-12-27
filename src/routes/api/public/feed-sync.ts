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
          // The @CantonSignals X record rides along as its OWN background task with its own time limit, started
          // without waiting: the feed's run and budget are untouched and an X failure cannot reach the feed.
          // It makes one X request at a time, so it takes at most one of the run's outbound connections.
          void runInBackground(async () => { const { runXStep } = await import("@/xdata/x-history.server"); await runXStep({ budgetMs: 20_000 }); }, { detach: true }).catch(() => {});
          return Response.json(await runInBackground(() => runFeedSync()));
        } catch (error) {
          console.error(`Feed sync failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Feed sync failed" }, { status: 500 });
        }
      },
    },
  },
});
