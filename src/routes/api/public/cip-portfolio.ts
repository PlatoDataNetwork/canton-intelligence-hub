import { createFileRoute } from "@tanstack/react-router";

/* Modeled $1M CIP portfolio, deployed once (day 1) at the index formula. Not real custody. */
const ID = "live-1m";
export const Route = createFileRoute("/api/public/cip-portfolio")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=30" };
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const read = () => supabaseAdmin.from("cip_live_portfolio").select("*").eq("id", ID).maybeSingle();
          let { data } = await read();
          if (!data) {
            const { cantonIndex } = await import("@/research/canton-index.server");
            const { deploy } = await import("@/cip-live/portfolio-math");
            const idx: any = await cantonIndex(new URL(request.url).origin);
            if (idx.liveError) throw new Error("live prices unavailable");
            const holdings = deploy(1_000_000, idx.constituents);
            const cc = holdings.find((x) => x.id === "canton-network");
            if (!cc || holdings.length < 2) throw new Error("basket incomplete");
            await supabaseAdmin.from("cip_live_portfolio").upsert({ id: ID, start_date: new Date().toISOString().slice(0, 10), initial_capital: 1_000_000, cc_price: cc.entryPrice, holdings }, { onConflict: "id", ignoreDuplicates: true });
            ({ data } = await read());
          }
          return Response.json(data, { headers: h });
        } catch (e) {
          console.error(`CIP portfolio failed: ${e instanceof Error ? e.message : e}`);
          return Response.json({ error: "Portfolio unavailable" }, { status: 502, headers: h });
        }
      },
    },
  },
});
