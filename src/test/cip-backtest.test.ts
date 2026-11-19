import { describe, expect, it } from 'vitest';
import { currentBasket, dailyPrices, resetWithCosts, runBacktest, type BacktestConfig, type PriceHistory } from '../research/cip-backtest';
import { CANDIDATES } from '../research/cip-candidates';
import basketSnapshot from '../../public/canton/data/cip-backtest-basket.json';
import priceSnapshot from '../../public/canton/data/cip-backtest-history.json';
const config: BacktestConfig = { start: '2026-11-01', end: '2026-11-03', capital: 1000, feeBps: 0, slippageBps: 0 };
const stamp = (d: number) => Date.UTC(2026, 10, d);
const histories: PriceHistory = { 'canton-network': [[stamp(1), 2], [stamp(2), 2.2], [stamp(3), 1.1]], a: [[stamp(1), 4], [stamp(2), 4], [stamp(3), 4]] };
describe('Fixed-current-basket self-financing backtest', () => {
  it('marks old quantities before reset and conserves value without costs', () => {
    const r = runBacktest(['canton-network', 'a'], histories, config);
    expect(r.rows.map(x => x.gross)).toEqual([1000, 1050, 787.5]);
    expect(r.rows.map(x => x.net)).toEqual([1000, 1050, 787.5]);
    expect(r.rows[1]?.positions[0]?.previousQuantity).toBe(250);
    for (const row of r.rows) expect(row.positions.reduce((s, x) => s + x.quantity * x.price, 0)).toBeCloseTo(row.preNet ?? 0);
  });
  it('targets 50% CC and equal-dollar ecosystem weights that sum to one', () => {
    const r = runBacktest(['canton-network', 'a'], histories, config);
    expect(r.weights).toEqual({ 'canton-network': 0.5, a: 0.5 });
    expect(Object.values(r.weights).reduce((a, b) => a + b, 0)).toBe(1);
  });
  it('allows market gains and losses rather than capital flows', () => {
    const r = runBacktest(['canton-network', 'a'], histories, config);
    expect(r.grossReturn).toBeCloseTo(-21.25);
    expect(r.rows[1]?.gross).toBe(1050);
    expect(r.rows[2]?.netDrawdown).toBeCloseTo(-25);
  });
  it('deducts fees and slippage from capital including initial establishment', () => {
    const r = runBacktest(['canton-network', 'a'], histories, { ...config, feeBps: 50, slippageBps: 50 });
    expect(r.rows[0]?.net).toBeCloseTo(1000 / 1.01);
    expect(r.rows[0]?.cost).toBeCloseTo(1000 - 1000 / 1.01);
    for (const row of r.rows) expect((row.net ?? 0) + (row.cost ?? 0)).toBeCloseTo(row.preNet ?? 0);
    expect(r.netReturn).toBeLessThan(r.grossReturn ?? 0);
  });
  it('solves costs on the absolute buy-plus-sell notional with no added capital', () => {
    const r = resetWithCosts(1000, { a: 800, b: 200 }, { a: 0.5, b: 0.5 }, .01);
    expect(r.traded).toBeCloseTo(600); expect(r.cost).toBeCloseTo(6); expect(r.available).toBeCloseTo(994);
    expect(r.available + r.cost).toBeCloseTo(1000);
    expect(() => resetWithCosts(1000, {}, { a: .9 }, 0)).toThrow('sum to one');
  });
  it('pauses missing held prices, preserves units, and resumes from the last actual reset', () => {
    const r = runBacktest(['canton-network', 'a'], { ...histories, a: [[stamp(1), 4], [stamp(3), 4]] }, config);
    expect(r.rows[1]?.status).toBe('paused'); expect(r.rows[1]?.net).toBeNull();
    expect(r.rows[1]?.missing).toEqual(['a']); expect(r.rows[2]?.gross).toBe(775);
    expect(r.rows[2]?.positions[0]?.previousQuantity).toBe(250); expect(r.volatility).toBeNull();
  });
  it('never synthesizes pre-inception values or uses intraday prices as UTC resets', () => {
    expect(dailyPrices({ a: [[stamp(1) + 60000, 10], [stamp(2), 0], [stamp(3), 3]] })).toEqual({ a: { '2026-11-03': 3 } });
    const r = runBacktest(['canton-network', 'a'], { ...histories, a: [[stamp(3), 4]] }, config);
    expect(r.firstDate).toBe('2026-11-03'); expect(r.pausedDays).toBe(2); expect(r.rows[0]?.gross).toBeNull();
  });
  it('does not use future prices or future date range information in earlier resets', () => {
    const original = runBacktest(['canton-network', 'a'], histories, config);
    const changed = runBacktest(['canton-network', 'a'], { ...histories, a: [...(histories['a'] ?? []).slice(0, 2), [stamp(3), 1000]] }, config);
    expect(changed.rows.slice(0, 2)).toEqual(original.rows.slice(0, 2));
    expect(runBacktest(['canton-network', 'a'], histories, { ...config, end: '2026-11-02' }).rows).toEqual(original.rows.slice(0, 2));
  });
  it('uses only current quotes to screen fixed membership, not historical price availability', () => {
    const candidates = [{ id: 'canton-network', pid: null, name: 'CC', symbol: 'CC' }, { id: 'a', pid: null, name: 'A', symbol: 'A' }, { id: 's', pid: null, name: 'Stable', symbol: 'S', stable: true }];
    const markets = candidates.map(c => ({ id: c.id, current_price: 1, total_volume: 200000, market_cap: 2000000, price_change_percentage_24h: null }));
    const basket = currentBasket(candidates, markets);
    expect(basket.map(c => c.target)).toEqual([.5, .5, 0]);
    const r = runBacktest(basket.filter(c => c.target > 0).map(c => c.id), { 'canton-network': histories['canton-network'] ?? [] }, config);
    expect(r.validDays).toBe(0); expect(r.pausedDays).toBe(3);
  });
  it('derives modelled NAV from explicit dollar capital, not index points', () => {
    const r = runBacktest(['canton-network', 'a'], histories, { ...config, capital: 1000000 });
    expect(r.rows[0]?.index).toBe(1000); expect(r.rows[0]?.nav).toBe(.01);
    const small = runBacktest(['canton-network', 'a'], histories, config);
    expect(small.rows[0]?.index).toBe(1000); expect(small.rows[0]?.nav).toBe(.00001);
  });
  it('runs the genuine current snapshot without dropping an eligible asset for missing coverage', () => {
    const basket = currentBasket(CANDIDATES, basketSnapshot.markets).filter(c => c.target > 0);
    expect(basket).toHaveLength(18);
    expect(basket.find(c => c.id === 'canton-network')?.target).toBe(.5);
    const history: PriceHistory = {};
    for (const [id, points] of Object.entries(priceSnapshot.prices)) history[id] = points.flatMap(point => {
      const [timestamp, price] = point;
      return timestamp === undefined || price === undefined ? [] : [[timestamp, price] as [number, number]];
    });
    const r = runBacktest(basket.map(c => c.id), history, { ...config, start: '2026-06-01', end: '2026-11-13', capital: 250000, feeBps: 10, slippageBps: 15 });
    expect(r.validDays).toBe(131); expect(r.pausedDays).toBe(35);
    expect(r.rows.at(-1)?.gross).toBeCloseTo(232552.17, 2);
    expect(r.rows.at(-1)?.net).toBeCloseTo(229619.91, 2);
    for (const row of r.rows) expect(row.positions.reduce((s,p) => s+p.afterValue,0) + (row.cost ?? 0)).toBeCloseTo(row.preNet ?? 0, 5);
  });
  it('rejects invalid dates and unfunded old holdings', () => {
    expect(() => runBacktest(['canton-network','a'],histories,{...config,start:'2026-02-30'})).toThrow('date range');
    expect(() => resetWithCosts(1000,{a:2000},{a:1},.01)).toThrow('exceed available');
  });
});