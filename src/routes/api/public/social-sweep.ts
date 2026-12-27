import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// One tick of the rotating X directory sweep. Billed per read, so this is cron-authenticated and
// the cap lives in src/social/sweep-plan.ts, not in the caller — firing this more often cannot
// spend more than the daily allowance.
export const Route = createFileRoute("/api/public/social-sweep")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runSocialSweep } = await import("@/social/social-sweep.server");
          return Response.json(await runSocialSweep());
        } catch (error) {
          console.error(`Social sweep failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Social sweep failed" }, { status: 500 });
        }
      },
    },
  },
});
