import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runInBackground } from "@/lib/server/background";

export const Route = createFileRoute("/api/public/intel/collect")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean };
          void body;
          const { collect } = await import("@/intel/engine.server");
          return Response.json(await runInBackground(() => collect()));
        } catch (error) {
          console.error("intel collect failed", error);
          return Response.json({ error: "intel collect failed" }, { status: 500 });
        }
      },
    },
  },
});
