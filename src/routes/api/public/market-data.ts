import { createFileRoute } from "@tanstack/react-router";
import { PRICED_ASSETS as CANDIDATES } from "@/research/cip-basket";
import ASSET_SNAPSHOT from "@/asset-page/asset-snapshot.json";

// Same-origin, allow-listed CoinGecko proxy so the company Market tab uses the
// server-side key (never sent to browsers) instead of hitting the shared rate limit.
const ID = /^[a-z0-9_-]{1,160}$/;
const DAYS = new Set(["7", "30", "90", "365"]);

// Only assets the app actually shows (CIPX candidates, asset pages, company Market tabs) may be requested.
const ALLOWED = new Set<string>([
  ...CANDIDATES.map((c) => c.id), ...Object.keys(ASSET_SNAPSHOT),
  "frax-share", "goat-network", "redstone-oracles", "thetanuts-finance", "trakx", "connect-token-wct",
  "xreserve-bridged-usdc-canton", "usd1-wlfi", "bitsafe-bridged-wrapped-bitcoin-canton", "hashnote-usyc",
  "node-2", "houdini-swap", "monerium-eur-money-2", "solv-protocol", "pyth-network", "layerzero", "chainlink", "wormhole",
]);

// Company search uses this exact local catalog. Expand only its markets/chart
// reads, not the more expensive profile, candles or intraday endpoints.
let catalogIds: Set<string> | null = null;
export async function isAllowedMarketAsset(id: string, kind: string | null) {
  if (!ID.test(id)) return false;
  if (ALLOWED.has(id)) return true;
  if (kind !== "markets" && kind !== "chart") return false;
  if (!catalogIds) {
    const { default: catalog } = await import("../../../../public/canton/data/assets.json");
    catalogIds = new Set(catalog.map(asset => asset.id));
  }
  return catalogIds.has(id);
}

export const Route = createFileRoute("/api/public/market-data")({
  server: { handlers: { GET: async ({ request }) => {
    const q = new URL(request.url).searchParams;
    const id = q.get("id") ?? "", kind = q.get("kind");
    if (!await isAllowedMarketAsset(id, kind)) return Response.json({ error: "Invalid asset" }, { status: 400 });
    let url: string;
    if (kind === "markets") url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${id}&price_change_percentage=24h,7d,30d,1y`;
    else if (kind === "chart" && DAYS.has(q.get("days") ?? "")) url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${q.get("days")}&interval=daily`;
    // Intraday: CoinGecko returns ~5-minute points for 1 day and hourly points up to 90 days.
    else if (kind === "intraday" && ["1", "7", "30"].includes(q.get("days") ?? "")) url = `https://api.coingecko.com/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${q.get("days")}`;
    // Full coin profile (links, supply, ATH/ATL, developer + community stats) and OHLC candles for asset pages.
    else if (kind === "coin") url = `https://api.coingecko.com/api/v3/coins/${id}?localization=false&tickers=false&market_data=true&community_data=true&developer_data=true&sparkline=false`;
    else if (kind === "ohlc" && ["1", "7", "30", "90", "365"].includes(q.get("days") ?? "")) url = `https://api.coingecko.com/api/v3/coins/${id}/ohlc?vs_currency=usd&days=${q.get("days")}`;
    else return Response.json({ error: "Invalid request" }, { status: 400 });
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; CantonSignals/1.0)" };
    const key = process.env["COINGECKO_API_KEY"];
    if (key) headers["x-cg-demo-api-key"] = key;
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
      if (!r.ok) return Response.json({ error: "Market data provider unavailable" }, { status: 502 });
      return new Response(await r.text(), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${kind === "chart" || kind === "coin" ? 900 : kind === "ohlc" ? 300 : kind === "intraday" ? 120 : 60}` } });
    } catch { return Response.json({ error: "Market data provider unavailable" }, { status: 502 }); }
  } } },
});
