import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/social-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runSocial } = await import("@/research/social.server");
          return Response.json(await runSocial());
        } catch (error) {
          console.error(`Social publish failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Social publish failed" }, { status: 500 });
        }
      },
    },
  },
});
