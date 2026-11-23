import { createFileRoute } from "@tanstack/react-router";
import { CORS, publicDb } from "@/lib/server/public-db";

// Public read of the twice-daily Overview figures.
export const Route = createFileRoute("/api/public/overview-stats")({
  server: {
    handlers: {
      GET: async () => {
        const { data, error } = await publicDb().from("overview_stats").select("stats,refreshed_at").eq("id", "main").maybeSingle();
        if (error || !data) return Response.json({ error: "unavailable" }, { status: 404, headers: CORS });
        return Response.json(data, { headers: { ...CORS, "Cache-Control": "public, max-age=600" } });
      },
    },
  },
});
