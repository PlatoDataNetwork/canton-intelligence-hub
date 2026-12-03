import { createFileRoute } from "@tanstack/react-router";

// Recorded AI and search crawler page reads for the GEO tab: totals per crawler, per day and per address.
export const Route = createFileRoute("/api/public/crawler-visits")({
  server: { handlers: { GET: async ({ request }) => {
    const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
    try {
      const { publicDb } = await import("@/lib/server/public-db");
      const { data, error } = await publicDb().rpc("crawler_visit_stats", { p_days: days });
      if (error) throw error;
      return Response.json({ window: days, ...(data as object) }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } });
    } catch {
      return Response.json({ error: "Crawler visits are unavailable right now." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  } } },
});
