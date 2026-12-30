import { createFileRoute } from "@tanstack/react-router";

/* Intraday observed index levels: marks the one CIPX basket at live quotes and serves the saved minute readings.
   Readings are stored in the `extended` column of cip_index_ticks (a storage name only). */
export const Route = createFileRoute("/api/public/cip-compare")({
  server: { handlers: { GET: async () => {
    const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=25" };
    try {
      const { publicClient, fetchMarkets, CANDIDATES } = await import("@/research/canton-index.server");
      const { analyse } = await import("@/cip-compare/compare-math");
      const livePromise = fetchMarkets(2500).then(rows => Object.fromEntries(rows.map(m => [m.id, m])), () => ({}));
      const db = publicClient();
      const { data, error } = await db.from("cip_market_snapshots").select("day,captured_at,markets").order("day").limit(2000);
      if (error) throw new Error("archive unreadable");
      const live: Record<string, any> = await livePromise;
      const { currentRun, RESET_DAY } = await import("@/research/cip-math");
      const snaps = currentRun((data ?? []) as any[]);
      const index = analyse(snaps, CANDIDATES, live);
      // Observed levels only: one row per minute, recorded when live prices are available.
      // Saving needs the privileged host; hosts without that key only read, through the public read rule.
      if (process.env["SUPABASE_SERVICE_ROLE_KEY"] && Object.keys(live).length && index.level) try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        await supabaseAdmin.from("cip_index_ticks").upsert({ ts: new Date(Math.floor(Date.now() / 60000) * 60000).toISOString(), extended: index.level }, { onConflict: "ts", ignoreDuplicates: true });
      } catch (e) { console.error("cip-compare save failed", e instanceof Error ? e.message : e); }
      // Readings from before a restart belong to the earlier run and would draw a false drop.
      const restart = snaps[0]?.day >= RESET_DAY ? Date.parse(snaps[0].captured_at) : 0;
      const since = new Date(Math.max(Date.now() - 30 * 86400_000, restart)).toISOString();
      const { data: ticks } = await db.from("cip_index_ticks").select("ts,extended").gte("ts", since).order("ts", { ascending: false }).limit(20000);
      const readings = (ticks ?? []).reverse().filter((t: any) => t.extended != null).map((t: any) => ({ ts: t.ts, level: t.extended }));
      return Response.json({ generated: new Date().toISOString(), live: Object.keys(live).length > 0, index, ticks: readings }, { headers: h });
    } catch (e) {
      console.error("cip-compare failed", e instanceof Error ? e.message : e);
      return Response.json({ error: "Index readings unavailable" }, { status: 502, headers: h });
    }
  } } },
});
