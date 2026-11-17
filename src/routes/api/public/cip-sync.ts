import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export const Route = createFileRoute("/api/public/cip-sync")({
  server: { handlers: { POST: async ({ request }) => {
    const failure = await authenticateCronRequest(request);
    if (failure) return failure;
    try {
      const { fetchMarkets } = await import("@/research/canton-index.server");
      const markets = await fetchMarkets();
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("cip_market_snapshots").upsert({ day: new Date().toISOString().slice(0, 10), captured_at: new Date().toISOString(), markets: JSON.parse(JSON.stringify(markets)) }, { onConflict: "day", ignoreDuplicates: true });
      if (error) throw new Error("Snapshot could not be stored");
      return Response.json({ success: true, observations: markets.length });
    } catch (e) { console.error("cip-sync failed", e instanceof Error ? e.message : e); return Response.json({ error: "Daily market capture failed; previous basket retained" }, { status: 502 }); }
  } } },
});