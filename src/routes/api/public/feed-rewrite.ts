import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/feed-rewrite")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const body = (await request.json().catch(() => ({}))) as { resume?: boolean; urls?: unknown; retitle?: boolean };
          const urls = Array.isArray(body.urls) ? body.urls.filter((u): u is string => typeof u === "string" && u.startsWith("https://")).slice(0, 20) : undefined;
          const { runRewriteBatch, retitleBatch } = await import("@/research/rewrite.server");
          if (body.retitle === true) return Response.json(await retitleBatch(new Request(request.url), 40));
          // Detached request + request-owned background work: the scheduler's short
          // response window cannot abort AI calls or strand the five-minute lock.
          const { runInBackground } = await import("@/lib/server/background");
          return Response.json(await runInBackground(() => runRewriteBatch(new Request(request.url), { resume: body.resume === true, ...(urls ? { urls } : {}) })));
        } catch (error) {
          console.error(`Feed rewrite failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Feed rewrite failed" }, { status: 500 });
        }
      },
    },
  },
});
