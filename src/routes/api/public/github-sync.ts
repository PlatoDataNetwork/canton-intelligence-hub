import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";

// Hourly scheduled refresh of the GitHub directory: each run pulls the oldest batch
// of registry/developer accounts so every account is refreshed at least once a day.
export const Route = createFileRoute("/api/public/github-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = z.object({ kind: z.enum(["hourly", "accounts", "repos", "events"]).default("hourly") }).safeParse(await request.json().catch(() => ({})));
          if (!body.success) return Response.json({ error: "Invalid GitHub refresh kind" }, { status: 400 });
          const deadline = Date.now() + 3_200;
          if (body.data.kind === "events") {
            const { runGithubEventsSync } = await import("@/research/github-events.server");
            return Response.json(await runGithubEventsSync(deadline));
          }
          const { runGithubSync, runRepoSync } = await import("@/research/github-sync.server");
          if (body.data.kind === "accounts") return Response.json(await runGithubSync(deadline));
          if (body.data.kind === "repos") return Response.json(await runRepoSync(deadline));
          // Compatibility with the prior hourly schedule until its replacement is installed.
          const accounts = await runGithubSync(deadline);
          const repos = Date.now() < deadline - 800 ? await runRepoSync(deadline) : { skipped: "next repository run" };
          return Response.json({ accounts, repos });
        } catch (error) {
          console.error(`GitHub sync failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "GitHub sync failed" }, { status: 500 });
        }
      },
    },
  },
});
