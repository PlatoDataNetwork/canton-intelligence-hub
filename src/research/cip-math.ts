export const CC_ID = "canton-network";
/** Live run inception: earlier archived days are kept but never enter the index. */
export const INCEPTION_DAY = "2026-11-19";
/** Owner's decision, 2026-12-30: the index restarts at 1,000 with the 2027-01-01 00:00 UTC close. */
export const RESET_DAY = "2027-01-01";
/** The stored days that make up the current run. The earlier run stays in force until the first close on or
 *  after RESET_DAY is stored; its days are kept in the archive and never joined to the new run. */
export function currentRun<T extends { day: string }>(snapshots: T[]): T[] {
  const restarted = snapshots.filter(s => s.day >= RESET_DAY);
  return restarted.length ? restarted : snapshots.filter(s => s.day >= INCEPTION_DAY);
}
export const RULES = { minVolume: 100_000, minMarketCap: 1_000_000, base: 1000, ccWeight: 0.5, rebalance: "daily", timezone: "UTC" };
export type Market = { id: string; current_price: number; market_cap: number; total_volume: number; price_change_percentage_24h: number | null };
export type Candidate = { id: string; pid: string | null; name: string; symbol: string; native?: boolean; stable?: boolean; source?: string; connection?: string; smallCap?: boolean };
/** Named low-volume constituents held as a fixed 5% sleeve (volume floor waived, price still required). */
export const SMALL_CAP_WEIGHT = 0.05;
export function eligibility(c: Candidate, m?: Market) {
  if (c.stable) return "Stablecoin — excluded";
  if (!m || !Number.isFinite(m.current_price) || m.current_price <= 0) return "No reliable public market price";
  if (c.smallCap) return null;
  if (m.total_volume < RULES.minVolume) return "24h volume under $100,000";
  if (!c.native && m.market_cap < RULES.minMarketCap) return "Market cap under $1,000,000";
  return null;
}
/** 50% Canton Coin; 40% equal across every other criteria-met constituent; the 10% Registry-only sleeve
 *  (equal across criteria-met Official Canton Registry companies) gives 5% to the named small-cap sleeve when any qualify. Without a registry list the remainder is shared equally. */
export function targetWeights(ids: string[], registryIds?: Iterable<string>, smallCapIds?: Iterable<string>) {
  const unique = [...new Set(ids)];
  const small = new Set(smallCapIds ?? []);
  const smallIn = unique.filter(id => id !== CC_ID && small.has(id));
  const others = unique.filter(id => id !== CC_ID && !small.has(id));
  if (!unique.includes(CC_ID) || !others.length) return {} as Record<string, number>;
  const smallW = smallIn.length ? SMALL_CAP_WEIGHT : 0;
  const reg = new Set(registryIds ?? []);
  const registry = others.filter(id => reg.has(id));
  const rest = 0.5 - smallW;
  const regW = registryIds && registry.length ? 0.1 - smallW : 0;
  const out: Record<string, number> = { [CC_ID]: 0.5 };
  for (const id of others) out[id] = (rest - regW) / others.length + (reg.has(id) && regW ? regW / registry.length : 0);
  for (const id of smallIn) out[id] = smallW / smallIn.length;
  return out;
}
/** Official Canton Registry members: candidates linked to a Project Registry profile. */
export const registryIdsOf = (cs: Candidate[]) => cs.filter(c => c.pid && c.id !== CC_ID).map(c => c.id);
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
    const target = targetWeights(ids, registryIdsOf(candidates), smallCapIdsOf(candidates));
    if (!Object.keys(target).length) { skipped.push(snap.day); continue; }
    if (series.length) level = Object.entries(units).reduce((sum, [id, q]) => sum + q * (markets[id]?.current_price ?? 0), 0);
    units = Object.fromEntries(ids.map(id => [id, level * (target[id] ?? 0) / (markets[id]?.current_price ?? 1)]));
    weights = target; lastMarkets = markets;
    series.push({ d: snap.day, v: level }); rebalances.push(snap.day);
  }
  return { series, rebalances, skipped, units, weights, lastMarkets };
}
export const smallCapIdsOf = (cs: Candidate[]) => cs.filter(c => c.smallCap).map(c => c.id);
