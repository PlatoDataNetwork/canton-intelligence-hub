import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runInBackground } from "@/lib/server/background";
import { z } from "zod";

/** An empty body means "no options"; a broken one is refused, so a mistyped dry run can never post. */
async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { return null; }
}

export const Route = createFileRoute("/api/public/social-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const body = z.object({ channel: z.enum(["x", "x_canton", "x_infiniti", "telegram", "linkedin", "facebook"]).optional(), dryRun: z.boolean().optional() }).safeParse(await readBody(request));
        if (!body.success) return Response.json({ error: "Invalid social request" }, { status: 400 });
        try {
          const { previewSocial, runSocial } = await import("@/research/social.server");
          // `?dryRun` or {"dryRun":true}: reports what the next hourly run would post, and posts nothing.
          const query = new URL(request.url).searchParams.get("dryRun");
          if (body.data.dryRun || (query !== null && query !== "false" && query !== "0")) return Response.json(await previewSocial(body.data.channel), { headers: { "Cache-Control": "no-store" } });
          return Response.json(await runInBackground(() => runSocial(new Date(), body.data.channel)));
        } catch (error) {
          console.error(`Social publish failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Social publish failed" }, { status: 500 });
        }
      },
    },
  },
});
