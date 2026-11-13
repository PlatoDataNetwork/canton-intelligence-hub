import { createClient } from "@supabase/supabase-js";
import { buildProtocol, eligibility, RULES, type Candidate, type Market, type Snapshot } from "./cip-math";
export { RULES } from "./cip-math";

export const CANDIDATES: Candidate[] = [
  { id: "canton-network", pid: null, name: "Canton Coin", symbol: "CC", native: true },
  { id: "bitsafe-bridged-wrapped-bitcoin-canton", pid: "cbtc", name: "CBTC (BitSafe)", symbol: "CBTC", native: true },
  { id: "chainlink", pid: "chainlink", name: "Chainlink", symbol: "LINK" },
  { id: "layerzero", pid: "layerzero", name: "LayerZero", symbol: "ZRO" },
  { id: "pyth-network", pid: "pyth", name: "Pyth Network", symbol: "PYTH" },
  { id: "redstone-oracles", pid: "redstone", name: "RedStone", symbol: "RED" },
  { id: "wormhole", pid: "wormhole", name: "Wormhole", symbol: "W" },
  { id: "solv-protocol", pid: "solv-protocol", name: "Solv Protocol", symbol: "SOLV" },
  { id: "frax-share", pid: "frax", name: "Frax", symbol: "FRAX" },
  { id: "connect-token-wct", pid: "walletconnect", name: "WalletConnect", symbol: "WCT" },
  { id: "goat-network", pid: "goat-network", name: "GOAT Network", symbol: "GOATED" },
  { id: "thetanuts-finance", pid: "thetanuts", name: "Thetanuts Finance", symbol: "NUTS" },
  { id: "node-2", pid: "nodeops", name: "NodeOps", symbol: "NODE" },
  { id: "houdini-swap", pid: "houdini-swap", name: "Houdini Swap", symbol: "LOCK" },
  { id: "trakx", pid: "trakx", name: "Trakx", symbol: "TRKX" },
  { id: "rize", pid: "t-rize", name: "T-RIZE", symbol: "RIZE", connection: "Canton validator and tokenization builder", source: "https://www.canton.network/news/t-rize-group-strengthens-leadership-with-institutional-tokenization-of-structured-financial-products-on-canton-network" },
  { id: "lombard-protocol", pid: null, name: "Lombard", symbol: "BARD", connection: "Canton validator; BARD is on Ethereum", source: "https://www.lombard.finance/blog/lombard-joins-canton-network-as-validator-expanding-institutional-bitcoin-use-cases-in-the-canton-ecosystem/" },
  { id: "hackenai", pid: "hacken", name: "Hacken", symbol: "HAI", connection: "Canton security audit provider", source: "https://hacken.io/network/canton/" },
  { id: "mintify", pid: "mintify", name: "Mintify", symbol: "MINT", connection: "Validator participation announced; public price feed unverified", source: "https://mintify.com/news/mintify-joins-canton-network-as-a-validator" },
  { id: "crypto-com-chain", pid: "crypto-com", name: "Cronos / Crypto.com", symbol: "CRO", connection: "Crypto.com is directory-listed as a Canton validator; CRO is not Canton-native", source: "https://www.canton.network/ecosystem" },
  { id: "xreserve-bridged-usdc-canton", pid: "usdc", name: "USDCx", symbol: "USDCX", stable: true },
  { id: "usd1-wlfi", pid: "usd1", name: "USD1", symbol: "USD1", stable: true },
];


function publicClient() {
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Market archive is unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key); return fetch(input, { ...init, headers });
  } } });
}
export async function fetchMarkets(): Promise<Market[]> {
  const response = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${CANDIDATES.map(c => c.id).join(",")}&price_change_percentage=24h`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error("Public market provider unavailable");
  const rows = await response.json() as Market[];
  if (!Array.isArray(rows) || !rows.some(m => m.id === "canton-network")) throw new Error("Incomplete market response");
  return rows;
}
export async function cantonIndex(origin: string) {
  const client = publicClient();
  const { data: archived, error } = await client.from("cip_market_snapshots").select("day,captured_at,markets").order("day").limit(2000);
  if (error) throw new Error("Market archive could not be read");
  const snapshots = (archived ?? []) as unknown as Snapshot[];
  let live: Market[] = [], liveError = false;
  try { live = await fetchMarkets(); } catch { liveError = true; }
  if (!snapshots.length && !live.length) throw new Error("No market observations available");
  const today = new Date().toISOString().slice(0, 10);
  // Preview quotes are not durable closes and never masquerade as a daily rebalance.
  const basis = snapshots.length ? snapshots : [{ day: today, captured_at: new Date().toISOString(), markets: live }];
  const built = buildProtocol(basis, CANDIDATES);
  const last = built.series.at(-1);
  const quotes = live.length ? Object.fromEntries(live.map(m => [m.id, m])) : built.lastMarkets;
  const marked = Object.entries(built.units).every(([id]) => (quotes[id]?.current_price ?? 0) > 0);
  const currentLevel = marked && last ? Object.entries(built.units).reduce((sum, [id, q]) => sum + q * (quotes[id]?.current_price ?? 0), 0) : last?.v ?? null;
  const constituents = CANDIDATES.map(c => {
    const m = quotes[c.id];
    const target = built.weights[c.id] ?? 0;
    const inception = basis.find(s => s.day === built.series[0]?.d)?.markets.find(x => x.id === c.id)?.current_price;
    return { ...c, native: !!c.native, excluded: target ? null : eligibility(c, built.lastMarkets[c.id] ?? m) ?? "Not in latest daily basket", price: m?.current_price ?? null, change24h: m?.price_change_percentage_24h ?? null, changeSinceInception: inception && m ? (m.current_price / inception - 1) * 100 : null, marketCap: m?.market_cap ?? null, volume: m?.total_volume ?? null, target, units: built.units[c.id] ?? 0, weight: marked && currentLevel ? (built.units[c.id] ?? 0) * (m?.current_price ?? 0) / currentLevel : target };
  });
  const response = await fetch(new URL("/canton/data/canton-index-history.json", origin));
  const history = await response.json() as { prices: Record<string, [number, number][]> };
  const cc = (history.prices["canton-network"] ?? []).map(([t,p]) => ({ d: new Date(t).toISOString().slice(0,10), p }));
  if (quotes["canton-network"]) cc.push({ d: today, p: quotes["canton-network"].current_price });
  return { generated: new Date().toISOString(), rules: RULES, ...built, lastMarkets: undefined, cc, constituents, currentLevel, liveError, provisional: !snapshots.length, lastRebalance: last?.d ?? null, nextRebalance: new Date(Date.parse(today + "T00:00:00Z") + 86400_000).toISOString(), archivedDays: snapshots.length, token: { issued: false, reserveVerified: false, nav: null } };
}
