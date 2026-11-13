/* Canton Index (CIX): an equal-dollar-weighted, monthly rebalanced index of
   Canton-anchored assets, following the SIP methodology (equal dollar weights,
   periodic rebalance back to 1/N). Eligibility is re-checked on every build. */

type Candidate = { id: string; pid: string | null; name: string; symbol: string; native?: boolean; stable?: boolean };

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
  { id: "xreserve-bridged-usdc-canton", pid: "usdc", name: "USDCx", symbol: "USDCX", stable: true },
  { id: "usd1-wlfi", pid: "usd1", name: "USD1", symbol: "USD1", stable: true },
];

export const RULES = { minVolume: 100_000, minMarketCap: 1_000_000, base: 1000, days: 120 };

const CG = "https://api.coingecko.com/api/v3";
async function cg<T>(path: string): Promise<T> {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(CG + path, { headers: { accept: "application/json" } });
    if (r.ok) return r.json() as Promise<T>;
    if (r.status !== 429) throw new Error(`Market data ${r.status}`);
    await new Promise((s) => setTimeout(s, 4000 * (i + 1)));
  }
  throw new Error("Market data is rate limited");
}

type Mkt = { id: string; current_price: number; market_cap: number; total_volume: number; price_change_percentage_24h: number | null };

export function eligibility(c: Candidate, m?: Mkt) {
  if (c.stable) return "Stablecoin — excluded so the index tracks ecosystem performance, not cash";
  if (!m || !m.current_price) return "No live market price";
  if ((m.total_volume || 0) < RULES.minVolume) return `24h volume under $${RULES.minVolume.toLocaleString("en-US")}`;
  if (!c.native && (m.market_cap || 0) < RULES.minMarketCap) return `Market cap under $${RULES.minMarketCap.toLocaleString("en-US")}`;
  return null;
}

/* Equal-dollar rebalance on the first day of each month: units_i = (level / N) / price_i. */
export function buildSeries(series: Record<string, [number, number][]>, ids: string[], base = RULES.base) {
  const days = new Map<string, Record<string, number>>();
  for (const id of ids) for (const [t, p] of series[id] || []) { const d = new Date(t).toISOString().slice(0, 10); (days.get(d) || days.set(d, {}).get(d)!)[id] = p; }
  const dates = [...days.keys()].sort().filter((d) => ids.every((id) => (days.get(d)![id] ?? 0) > 0));
  const out: { d: string; v: number }[] = [], rebalances: string[] = [];
  let units: Record<string, number> = {}, level = base, month = "";
  for (const d of dates) {
    const px = days.get(d)!;
    if (out.length) level = ids.reduce((a, id) => a + (units[id] ?? 0) * (px[id] ?? 0), 0);
    if (d.slice(0, 7) !== month) { month = d.slice(0, 7); units = Object.fromEntries(ids.map((id) => [id, level / ids.length / (px[id] ?? 1)])); rebalances.push(d); }
    out.push({ d, v: Math.round(level * 100) / 100 });
  }
  const last = dates.length ? days.get(dates[dates.length - 1]!)! : ({} as Record<string, number>);
  const total = ids.reduce((a, id) => a + (units[id] || 0) * (last[id] || 0), 0) || 1;
  const weights = Object.fromEntries(ids.map((id) => [id, ((units[id] || 0) * (last[id] || 0)) / total]));
  return { series: out, rebalances, weights };
}

let memo: { at: number; data: unknown } | null = null;
/* History comes from the committed daily snapshot (scripts/canton-index-history.py);
   only today's prices are fetched live, one request per hour. */
export async function cantonIndex(origin: string) {
  if (memo && Date.now() - memo.at < 3600_000) return memo.data;
  try {
    const hist = (await (await fetch(new URL("/canton/data/canton-index-history.json", origin))).json()) as { prices: Record<string, [number, number][]> };
    const mk = await cg<Mkt[]>(`/coins/markets?vs_currency=usd&ids=${CANDIDATES.map((c) => c.id).join(",")}&price_change_percentage=24h,7d,30d`);
    const byId = Object.fromEntries(mk.map((m) => [m.id, m]));
    const rows = CANDIDATES.map((c) => ({ ...c, market: byId[c.id] || null, excluded: eligibility(c, byId[c.id]) }));
    const ids = rows.filter((r) => !r.excluded && hist.prices[r.id]?.length).map((r) => r.id);
    const series: Record<string, [number, number][]> = {};
    for (const id of ids) series[id] = [...(hist.prices[id] ?? []), [Date.now(), byId[id]?.current_price ?? 0]];
    const built = buildSeries(series, ids);
    const cc = (series["canton-network"] || []).map(([t, p]) => ({ d: new Date(t).toISOString().slice(0, 10), p }));
    const now = new Date(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
    const data = { generated: now.toISOString(), rules: RULES, nextRebalance: next, ...built, cc, constituents: rows.map((r) => ({ id: r.id, pid: r.pid, name: r.name, symbol: r.symbol, native: !!r.native, excluded: r.excluded, price: r.market?.current_price ?? null, change24h: r.market?.price_change_percentage_24h ?? null, marketCap: r.market?.market_cap ?? null, volume: r.market?.total_volume ?? null, weight: built.weights[r.id] ?? 0 })) };
    memo = { at: Date.now(), data };
    return data;
  } catch (e) {
    if (memo) return memo.data;
    throw e;
  }
}
