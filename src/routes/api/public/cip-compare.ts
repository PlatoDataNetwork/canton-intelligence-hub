import { createFileRoute } from "@tanstack/react-router";

/* Canton Pure Play vs Canton Extended Play, built from the same archived daily snapshots as CIP. */
export const Route = createFileRoute("/api/public/cip-compare")({
  server: { handlers: { GET: async () => {
    const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=25" };
    try {
      const { publicClient, fetchMarkets, CANDIDATES } = await import("@/research/canton-index.server");
      const { analyse, pureCandidates, extendedCandidates } = await import("@/cip-compare/compare-math");
      const livePromise = fetchMarkets(2500).then(rows => Object.fromEntries(rows.map(m => [m.id, m])), () => ({}));
      const { data, error } = await publicClient().from("cip_market_snapshots").select("day,captured_at,markets").order("day").limit(2000);
      if (error) throw new Error("archive unreadable");
      const live: Record<string, any> = await livePromise;
      const { INCEPTION_DAY } = await import("@/research/cip-math");
      const snaps = ((data ?? []) as any[]).filter((s) => s.day >= INCEPTION_DAY);
      const pure = analyse(snaps, pureCandidates(CANDIDATES), live), extended = analyse(snaps, extendedCandidates(CANDIDATES), live);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      // Observed levels only: one row per minute, recorded when live prices are available.
      if (Object.keys(live).length && pure.level && extended.level) await supabaseAdmin.from("cip_index_ticks").upsert({ ts: new Date(Math.floor(Date.now() / 60000) * 60000).toISOString(), pure: pure.level, extended: extended.level }, { onConflict: "ts", ignoreDuplicates: true });
      const since = new Date(Date.now() - 30 * 86400_000).toISOString();
      const { data: ticks } = await supabaseAdmin.from("cip_index_ticks").select("ts,pure,extended").gte("ts", since).order("ts", { ascending: false }).limit(20000);
      return Response.json({ generated: new Date().toISOString(), live: Object.keys(live).length > 0, pure, extended, ticks: (ticks ?? []).reverse() }, { headers: h });
    } catch (e) {
      console.error("cip-compare failed", e instanceof Error ? e.message : e);
      return Response.json({ error: "Index comparison unavailable" }, { status: 502, headers: h });
    }
  } } },
});
