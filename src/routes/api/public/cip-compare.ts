import { createFileRoute } from "@tanstack/react-router";

/* Canton Pure Play vs Canton Extended Play, built from the same archived daily snapshots as CIP. */
export const Route = createFileRoute("/api/public/cip-compare")({
  server: { handlers: { GET: async () => {
    const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=25" };
    try {
      const { publicClient, fetchMarkets, CANDIDATES } = await import("@/research/canton-index.server");
      const { analyse, pureCandidates, extendedCandidates } = await import("@/cip-compare/compare-math");
      const { data, error } = await publicClient().from("cip_market_snapshots").select("day,captured_at,markets").order("day").limit(2000);
      if (error) throw new Error("archive unreadable");
      let live: Record<string, any> = {};
      try { live = Object.fromEntries((await fetchMarkets()).map((m) => [m.id, m])); } catch { /* fall back to last close */ }
      const snaps = (data ?? []) as any[];
      return Response.json({ generated: new Date().toISOString(), live: Object.keys(live).length > 0, pure: analyse(snaps, pureCandidates(CANDIDATES), live), extended: analyse(snaps, extendedCandidates(CANDIDATES), live) }, { headers: h });
    } catch (e) {
      console.error("cip-compare failed", e instanceof Error ? e.message : e);
      return Response.json({ error: "Index comparison unavailable" }, { status: 502, headers: h });
    }
  } } },
});
