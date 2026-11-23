import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/briefing-build")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean };
          const { runBriefing } = await import("@/research/briefing.server");
          // Detached request so a scheduler hang-up doesn't abort the AI call.
          return Response.json(await runBriefing(new Request(request.url), { resume: body.resume === true }));
        } catch (error) {
          console.error(`Briefing build failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Briefing build failed" }, { status: 500 });
        }
      },
    },
  },
});
