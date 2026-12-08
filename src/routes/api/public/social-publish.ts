import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runInBackground } from "@/lib/server/background";
import { z } from "zod";

export const Route = createFileRoute("/api/public/social-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const body = z.object({ channel: z.enum(["x", "x_canton", "x_infiniti", "telegram", "linkedin", "facebook"]).optional() }).safeParse(await request.json().catch(() => ({})));
        if (!body.success) return Response.json({ error: "Invalid social channel" }, { status: 400 });
        try {
          const { runSocial } = await import("@/research/social.server");
          return Response.json(await runInBackground(() => runSocial(new Date(), body.data.channel)));
        } catch (error) {
          console.error(`Social publish failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Social publish failed" }, { status: 500 });
        }
      },
    },
  },
});
