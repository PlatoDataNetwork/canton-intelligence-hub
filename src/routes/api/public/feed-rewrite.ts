import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/feed-rewrite")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean };
          const { runRewriteBatch } = await import("@/research/rewrite.server");
          // Detached request so a scheduler disconnect doesn't abort the AI calls.
          return Response.json(await runRewriteBatch(new Request(request.url), { resume: body.resume === true }));
        } catch (error) {
          console.error(`Feed rewrite failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Feed rewrite failed" }, { status: 500 });
        }
      },
    },
  },
});
