import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/intel/discover")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean };
          void body;
          const { discover } = await import("@/intel/engine.server");
          return Response.json(await discover());
        } catch (error) {
          console.error("intel discover failed", error);
          return Response.json({ error: "intel discover failed" }, { status: 500 });
        }
      },
    },
  },
});
