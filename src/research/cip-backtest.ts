import { CC_ID, eligibility, registryIdsOf, smallCapIdsOf, targetWeights, tokenNav, type Candidate, type Market } from './cip-math';

export type PriceHistory = Record<string, [number, number][]>;
export type BacktestConfig = { start: string; end: string; capital: number; feeBps: number; slippageBps: number };
export type Position = { id: string; price: number; previousQuantity: number; quantity: number; target: number; beforeValue: number; afterValue: number; trade: number };
export type BacktestRow = { date: string; status: 'reset' | 'paused'; missing: string[]; gross: number | null; net: number | null; preNet: number | null; cost: number | null; traded: number | null; turnover: number | null; index: number | null; nav: number | null; grossDrawdown: number | null; netDrawdown: number | null; benchmark: number | null; positions: Position[] };

// Screens are evaluated only against the supplied current quote snapshot, never historical prices.
export function currentBasket(candidates: Candidate[], markets: Market[]) {
  const quotes = Object.fromEntries(markets.map(m => [m.id, m]));
  const screened = candidates.map(c => ({ ...c, excluded: eligibility(c, quotes[c.id]) }));
  const weights = targetWeights(screened.filter(c => c.excluded === null).map(c => c.id), registryIdsOf(candidates), smallCapIdsOf(candidates));
  return screened.map(c => ({ ...c, target: weights[c.id] ?? 0 }));
}

/** Accept only genuine positive observations exactly at 00:00 UTC. No same-day intraday quote substitution. */
export function dailyPrices(history: PriceHistory) {
  const out: Record<string, Record<string, number>> = {};
  for (const [id, points] of Object.entries(history)) {
    out[id] = {};
    for (const [timestamp, price] of points) {
      if (!Number.isFinite(timestamp) || timestamp % 86400000 !== 0 || !Number.isFinite(price) || price <= 0) continue;
      out[id][new Date(timestamp).toISOString().slice(0, 10)] = price;
    }
  }
  return out;
}

/** Solve B + c Σ|w_i B − oldValue_i| = V with 0 ≤ B ≤ V. Costs never require external capital. */
export function resetWithCosts(value: number, oldValues: Record<string, number>, weights: Record<string, number>, rate: number) {
  if (!(value > 0) || !Number.isFinite(value) || rate < 0 || rate >= 1 || !Number.isFinite(rate)) throw new Error('Invalid reset value or cost rate.');
  if (Object.values(oldValues).some(v => !Number.isFinite(v) || v < 0) || Object.values(oldValues).reduce((a,b) => a+b,0) > value * (1 + 1e-10)) throw new Error('Existing marked holdings cannot exceed available capital.');
  if (Object.values(weights).some(w => !Number.isFinite(w) || w < 0) || Math.abs(Object.values(weights).reduce((a, b) => a + b, 0) - 1) > 1e-10) throw new Error('Target weights must sum to one.');
  const ids = [...new Set([...Object.keys(weights), ...Object.keys(oldValues)])];
  const trades = (b: number) => ids.reduce((sum, id) => sum + Math.abs((weights[id] ?? 0) * b - (oldValues[id] ?? 0)), 0);
  let lo = 0, hi = value;
  for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (mid + rate * trades(mid) > value) hi = mid; else lo = mid; }
  const available = rate === 0 ? value : (lo + hi) / 2;
  const traded = trades(available), cost = rate * traded;
  return { available, traded, cost, allocations: Object.fromEntries(Object.entries(weights).map(([id, w]) => [id, w * available])) };
}

export function runBacktest(ids: string[], history: PriceHistory, config: BacktestConfig) {
  const weights = targetWeights(ids);
  if (!Object.keys(weights).length || ids.length !== new Set(ids).size) throw new Error('The fixed basket requires Canton Coin and at least one eligible ecosystem asset.');
  const start = Date.parse(config.start + 'T00:00:00Z'), end = Date.parse(config.end + 'T00:00:00Z');
  if (!Number.isFinite(start) || !Number.isFinite(end) || new Date(start).toISOString().slice(0,10) !== config.start || new Date(end).toISOString().slice(0,10) !== config.end || end < start || end - start > 5 * 366 * 86400000) throw new Error('Choose an ordered date range of at most five years.');
  if (!Number.isFinite(config.capital) || config.capital <= 0 || config.capital > 1e12) throw new Error('Initial capital must be positive and no more than $1 trillion.');
  if (![config.feeBps, config.slippageBps].every(x => Number.isFinite(x) && x >= 0 && x <= 1000)) throw new Error('Each trading assumption must be between 0 and 1,000 basis points.');
  const prices = dailyPrices(history), rows: BacktestRow[] = [];
  let grossUnits: Record<string, number> = {}, netUnits: Record<string, number> = {};
  let grossPeak = config.capital, netPeak = config.capital, benchmarkStart: number | undefined;
  const rate = (config.feeBps + config.slippageBps) / 10000;
  for (let t = start; t <= end; t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10), missing = ids.filter(id => prices[id]?.[date] === undefined);
    if (missing.length) {
      rows.push({ date, status: 'paused', missing, gross: null, net: null, preNet: null, cost: null, traded: null, turnover: null, index: null, nav: null, grossDrawdown: null, netDrawdown: null, benchmark: null, positions: [] });
      continue; // Retain all existing quantities; neither fabricate a valuation nor reset on a gap.
    }
    const p = Object.fromEntries(ids.map(id => [id, prices[id]?.[date] ?? 0]));
    const started = Object.keys(netUnits).length > 0;
    const oldValues = Object.fromEntries(ids.map(id => [id, (netUnits[id] ?? 0) * (p[id] ?? 0)]));
    const preNet = started ? Object.values(oldValues).reduce((a, b) => a + b, 0) : config.capital;
    const gross = started ? ids.reduce((sum, id) => sum + (grossUnits[id] ?? 0) * (p[id] ?? 0), 0) : config.capital;
    const reset = resetWithCosts(preNet, oldValues, weights, rate);
    const positions = ids.map(id => ({ id, price: p[id] ?? 0, previousQuantity: netUnits[id] ?? 0, quantity: (reset.allocations[id] ?? 0) / (p[id] ?? 1), target: weights[id] ?? 0, beforeValue: oldValues[id] ?? 0, afterValue: reset.allocations[id] ?? 0, trade: (reset.allocations[id] ?? 0) - (oldValues[id] ?? 0) }));
    grossUnits = Object.fromEntries(ids.map(id => [id, gross * (weights[id] ?? 0) / (p[id] ?? 1)]));
    netUnits = Object.fromEntries(positions.map(x => [x.id, x.quantity]));
    grossPeak = Math.max(grossPeak, gross); netPeak = Math.max(netPeak, reset.available);
    benchmarkStart ??= p[CC_ID];
    rows.push({ date, status: 'reset', missing: [], gross, net: reset.available, preNet, cost: reset.cost, traded: reset.traded, turnover: reset.traded / preNet, index: gross / config.capital * 1000, nav: tokenNav(reset.available, 0, 100_000_000), grossDrawdown: (gross / grossPeak - 1) * 100, netDrawdown: (reset.available / netPeak - 1) * 100, benchmark: benchmarkStart ? config.capital * (p[CC_ID] ?? 0) / benchmarkStart : null, positions });
  }
  const valid = rows.filter(r => r.status === 'reset'), last = valid.at(-1);
  const paused = rows.length - valid.length;
  const returns = valid.slice(1).map((r, i) => (r.net ?? 0) / (valid[i]?.net ?? 1) - 1);
  const mean = returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const volatility = !paused && returns.length > 1 ? Math.sqrt(returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1)) * Math.sqrt(365) * 100 : null;
  return { config: { ...config }, weights, rows, validDays: valid.length, pausedDays: paused, firstDate: valid[0]?.date ?? null, lastDate: last?.date ?? null, grossReturn: last?.gross != null ? (last.gross / config.capital - 1) * 100 : null, netReturn: last?.net != null ? (last.net / config.capital - 1) * 100 : null, maxDrawdown: valid.length ? Math.min(0, ...valid.map(r => r.netDrawdown ?? 0)) : null, volatility, totalCosts: valid.reduce((sum, r) => sum + (r.cost ?? 0), 0), totalTraded: valid.reduce((sum, r) => sum + (r.traded ?? 0), 0) };
}