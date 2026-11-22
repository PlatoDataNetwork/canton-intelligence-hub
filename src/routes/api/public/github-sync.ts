import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Hourly scheduled refresh of the GitHub directory: each run pulls the oldest batch
// of registry/developer accounts so every account is refreshed at least once a day.
export const Route = createFileRoute("/api/public/github-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runGithubSync, runRepoSync } = await import("@/research/github-sync.server");
          const [accounts, repos] = await Promise.all([runGithubSync(), runRepoSync()]);
          return Response.json({ accounts, repos });
        } catch (error) {
          console.error(`GitHub sync failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "GitHub sync failed" }, { status: 500 });
        }
      },
    },
  },
});
