import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runInBackground } from "@/lib/server/background";

export const Route = createFileRoute("/api/public/intel/process")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean };
          void body;
          const { processItems } = await import("@/intel/engine.server");
          return Response.json(await runInBackground(() => processItems(new Request(request.url), { resume: body.resume === true })));
        } catch (error) {
          console.error("intel process failed", error);
          return Response.json({ error: "intel process failed" }, { status: 500 });
        }
      },
    },
  },
});
