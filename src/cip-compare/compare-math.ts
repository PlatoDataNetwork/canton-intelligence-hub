import { buildProtocol, eligibility, type Candidate, type Market, type Snapshot } from "@/research/cip-math";

/** Pure Play = the original core CIP basket (Canton-built and Canton-anchored tokens, before the
 * large-cap additions); Extended Play = every identified token in the CIP basket. Both still pass
 * the same eligibility screen at each daily rebalance. */
export const PURE_PLAY_IDS = new Set(["canton-network", "bitsafe-bridged-wrapped-bitcoin-canton", "chainlink", "layerzero", "pyth-network", "redstone-oracles", "wormhole", "solv-protocol", "frax-share", "connect-token-wct", "goat-network", "lombard-protocol", "crypto-com-chain"]);
export const pureCandidates = (all: Candidate[]) => all.filter((c) => PURE_PLAY_IDS.has(c.id));
export const extendedCandidates = (all: Candidate[]) => all;

export type Row = { id: string; symbol: string; name: string; pid: string | null; weight: number; price: number | null; change24h: number | null; marketCap: number | null; volume: number | null };

/** Builds one variant: same 50% CC rule and daily rebalance, marked at live quotes. */
export function analyse(snapshots: Snapshot[], candidates: Candidate[], live: Record<string, Market>) {
  const b = buildProtocol(snapshots, candidates);
  const last = b.series.at(-1);
  const quote = (id: string) => live[id] ?? b.lastMarkets[id];
  const marked = Object.keys(b.units).every((id) => (quote(id)?.current_price ?? 0) > 0);
  const level = last ? (marked ? Object.entries(b.units).reduce((s, [id, q]) => s + q * (quote(id)?.current_price ?? 0), 0) : last.v) : null;
  const rows: Row[] = Object.keys(b.units).map((id) => {
    const c = candidates.find((x) => x.id === id)!, m = quote(id);
    const w = level ? ((b.units[id] ?? 0) * (m?.current_price ?? 0)) / level : b.weights[id] ?? 0;
    return { id, symbol: c.symbol, name: c.name, pid: c.pid, weight: w, price: m?.current_price ?? null, change24h: m?.price_change_percentage_24h ?? null, marketCap: m?.market_cap ?? null, volume: m?.total_volume ?? null };
  }).sort((a, z) => z.weight - a.weight);
  const excluded = candidates.filter((c) => !b.units[c.id]).map((c) => ({ symbol: c.symbol, name: c.name, reason: eligibility(c, b.lastMarkets[c.id]) ?? "Not in latest basket" }));
  return { series: b.series, level, rows, excluded, stats: stats(rows, b.series, level) };
}

export function stats(rows: Row[], series: { v: number }[], level: number | null) {
  const hhi = rows.reduce((s, r) => s + r.weight ** 2, 0);
  const rets = series.slice(1).map((p, i) => p.v / series[i]!.v - 1);
  const mean = rets.reduce((s, r) => s + r, 0) / (rets.length || 1);
  const vol = rets.length > 1 ? Math.sqrt(rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1)) * Math.sqrt(365) * 100 : null;
  return {
    count: rows.length,
    change24h: rows.reduce((s, r) => s + r.weight * (r.change24h ?? 0), 0),
    sinceBase: level ? (level / 1000 - 1) * 100 : null,
    effectiveN: hhi ? 1 / hhi : 0,
    topNonCc: rows.filter((r) => r.id !== "canton-network").reduce((m, r) => Math.max(m, r.weight), 0),
    liquidity: rows.reduce((s, r) => s + (r.volume ?? 0), 0),
    annualVol: vol,
  };
}

/** Pure Play allocation: Canton Coin 50%; Pure Play tokens meeting the constituent criteria share 40%
 * equally; every listed Pure Play token (excluding CC) shares 10% equally. If none meet the criteria
 * the 40% sleeve joins the equal-weight sleeve so weights always total 100%. */
export const CC_ID = "canton-network";
export type Allocation = { id: string; cc: number; criteria: number; equal: number; total: number; eligible: boolean };
export function allocatePurePlay(listed: string[], eligible: Set<string>): Allocation[] {
  const others = listed.filter((id) => id !== CC_ID);
  const met = others.filter((id) => eligible.has(id));
  const crit = met.length ? 0.4 / met.length : 0;
  const eq = others.length ? (met.length ? 0.1 : 0.5) / others.length : 0;
  const out: Allocation[] = [{ id: CC_ID, cc: others.length ? 0.5 : 1, criteria: 0, equal: 0, total: others.length ? 0.5 : 1, eligible: true }];
  for (const id of others) { const c = eligible.has(id) ? crit : 0; out.push({ id, cc: 0, criteria: c, equal: eq, total: c + eq, eligible: eligible.has(id) }); }
  return out;
}
