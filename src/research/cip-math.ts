export const CC_ID = "canton-network";
/** Live run inception: earlier archived days are kept but never enter the index. */
export const INCEPTION_DAY = "2026-11-19";
export const RULES = { minVolume: 100_000, minMarketCap: 1_000_000, base: 1000, ccWeight: 0.5, rebalance: "daily", timezone: "UTC" };
export type Market = { id: string; current_price: number; market_cap: number; total_volume: number; price_change_percentage_24h: number | null };
export type Candidate = { id: string; pid: string | null; name: string; symbol: string; native?: boolean; stable?: boolean; source?: string; connection?: string };
export function eligibility(c: Candidate, m?: Market) {
  if (c.stable) return "Stablecoin — excluded";
  if (!m || !Number.isFinite(m.current_price) || m.current_price <= 0) return "No reliable public market price";
  if (m.total_volume < RULES.minVolume) return "24h volume under $100,000";
  if (!c.native && m.market_cap < RULES.minMarketCap) return "Market cap under $1,000,000";
  return null;
}
export function targetWeights(ids: string[]) {
  const unique = [...new Set(ids)];
  const others = unique.filter(id => id !== CC_ID);
  if (!unique.includes(CC_ID) || !others.length) return {} as Record<string, number>;
  return Object.fromEntries(unique.map(id => [id, id === CC_ID ? 0.5 : 0.5 / others.length]));
}
export function tokenNav(reserveUsd: number, liabilitiesUsd: number, circulatingSupply: number) {
  return circulatingSupply > 0 ? (reserveUsd - liabilitiesUsd) / circulatingSupply : null;
}
export type Snapshot = { day: string; captured_at: string; markets: Market[] };
/** Close-to-close mark, then a self-financing daily reset. Never invent a missing quote. */
export function buildProtocol(snapshots: Snapshot[], candidates: Candidate[]) {
  let units: Record<string, number> = {}, level = RULES.base;
  let weights: Record<string, number> = {}, lastMarkets: Record<string, Market> = {};
  const series: { d: string; v: number }[] = [], rebalances: string[] = [], skipped: string[] = [];
  for (const snap of [...snapshots].sort((a, b) => a.day.localeCompare(b.day))) {
    const markets = Object.fromEntries(snap.markets.map(m => [m.id, m]));
    if (Object.keys(units).some(id => !((markets[id]?.current_price ?? 0) > 0))) { skipped.push(snap.day); continue; }
    const ids = candidates.filter(c => !eligibility(c, markets[c.id])).map(c => c.id);
    const target = targetWeights(ids);
    if (!Object.keys(target).length) { skipped.push(snap.day); continue; }
    if (series.length) level = Object.entries(units).reduce((sum, [id, q]) => sum + q * (markets[id]?.current_price ?? 0), 0);
    units = Object.fromEntries(ids.map(id => [id, level * (target[id] ?? 0) / (markets[id]?.current_price ?? 1)]));
    weights = target; lastMarkets = markets;
    series.push({ d: snap.day, v: level }); rebalances.push(snap.day);
  }
  return { series, rebalances, skipped, units, weights, lastMarkets };
}