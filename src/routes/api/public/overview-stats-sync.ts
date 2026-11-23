import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Twice-daily refresh of live Overview figures into overview_stats.
export const Route = createFileRoute("/api/public/overview-stats-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const head = { count: "exact" as const, head: true };
        const [all, news, adds] = await Promise.all([
          db.from("feed_items").select("id", head),
          db.from("feed_items").select("id", head).neq("source_type", "github"),
          db.from("registry_additions").select("id", head),
        ]);
        const err = all.error || news.error || adds.error;
        if (err) return Response.json({ ok: false }, { status: 502 });
        const stats = { signals: all.count ?? 0, news: news.count ?? 0, registryAdditions: adds.count ?? 0 };
        const { error } = await db.from("overview_stats").upsert({ id: "main", stats, refreshed_at: new Date().toISOString() });
        if (error) return Response.json({ ok: false }, { status: 502 });
        return Response.json({ ok: true, stats });
      },
    },
  },
});
