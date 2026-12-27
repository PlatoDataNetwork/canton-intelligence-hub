import { describe, expect, it } from 'vitest';
import { CANDIDATES } from '@/research/cip-basket';
import { registryIdsOf, smallCapIdsOf, targetWeights } from '@/research/cip-math';
import type { CipIdx } from './useCipIndexFeed';
import { heroStats, heroBar, heroPrice, heroChange } from './hero-stats';
const ids = ['canton-network', 'chainlink', 'lombard-protocol', 'hackenai'];
function feed(): CipIdx {
  const weights = targetWeights(ids, registryIdsOf(CANDIDATES), smallCapIdsOf(CANDIDATES));
  return { generated: '2026-12-27T16:00:00Z', lastRebalance: '2026-12-27', currentLevel: 1100, liveError: false,
    series: [{ d: '2026-11-19', v: 1000 }, { d: '2026-12-26', v: 900 }],
    constituents: ids.map((id, i) => ({ id, symbol: CANDIDATES.find(c => c.id === id)!.symbol, target: weights[id], weight: weights[id], price: 2, change24h: [1, 4, -3, null][i] ?? null })) };
}
const member = (symbol: string, change: number | null, price: number | null = 1) => ({ symbol, target: 0.02, weight: 0.02, change24h: change, price });
describe('Index hero feed statistics', () => {
  it('allocates overlapping Registry holdings and does not guess BARD by target size', () => {
    const s = heroStats(feed());
    expect(s.reliable).toBe(true);
    expect(s.sleeves.map(c => c.count)).toEqual([1, 2, 2]);
    expect(s.sleeves.map(c => c.live)).toEqual([0.5, 0.4, 0.1]);
    expect(s.held.find(c => c.symbol === 'BARD')?.target).toBeCloseTo(0.2);
  });
  it('allocates drifting live weights without double counting', () => {
    const f = feed();
    f.constituents!.forEach((c, i) => { c['weight'] = [0.529, 0.241, 0.18, 0.05][i]; });
    const s = heroStats(f);
    expect(s.sleeves[0]?.live).toBe(0.529);
    expect(s.sleeves[1]?.live).toBeCloseTo(0.241 * 0.2 / 0.25 + 0.18);
    expect(s.sleeves.reduce((a, c) => a + (c.live ?? 0), 0)).toBeCloseTo(1);
  });
  it('refuses uncertain grouping or a reset that differs from the shared rules', () => {
    const f = feed(); f.constituents![1]!['target'] = 0.01;
    expect(heroStats(f).sleeves[1]?.live).toBeNull();
    expect(heroStats(f).sleeves[2]?.count).toBeNull();
    f.constituents!.push(member('UNKNOWN', 1));
    expect(heroStats(f).reliable).toBe(false);
  });
  it('does not invent live weights from targets when a weight is missing', () => {
    const f = feed(); delete f.constituents![1]!['weight'];
    expect(heroStats(f).sleeves[1]?.live).toBeNull();
    expect(heroStats(f).sleeves[2]?.live).toBeNull();
  });
  it('counts held changes including CC, ignoring missing/nonfinite and unchanged values', () => {
    const f = feed(); f.constituents!.push(member('ZERO', 0), member('NAN', NaN), member('NOPRICE', 1, null), { symbol: 'OUT', target: 0, change24h: 2 });
    const s = heroStats(f);
    expect(s.up).toBe(3); expect(s.down).toBe(1);
    expect(s.held).toHaveLength(7);
  });
  it('ranks four moves per direction, with deterministic symbol ties and no CC or missing price', () => {
    const f = feed(); f.constituents = [member('CC', 90), member('B', 8), member('A', 8), member('C', 4), member('D', 3), member('E', 2), member('Z', -9), member('Y', -9), member('X', -2), member('NO', 80, null), member('NAN', NaN)];
    const s = heroStats(f);
    expect(s.rising.map(c => c.symbol)).toEqual(['A', 'B', 'C', 'D']);
    expect(s.falling.map(c => c.symbol)).toEqual(['Y', 'Z', 'X']);
    expect(s.largestMove).toBe(9); expect(heroBar(3, s.largestMove)).toBeCloseTo(100 / 3);
  });
  it('includes the live level and its observation date in daily-level extremes', () => {
    const s = heroStats(feed());
    expect(s.high).toEqual({ d: '2026-12-27', v: 1100 });
    expect(s.low).toEqual({ d: '2026-12-26', v: 900 });
    const f = feed(); f.currentLevel = 800;
    expect(heroStats(f).low).toEqual({ d: '2026-12-27', v: 800 });
  });
  it('chooses the earliest extreme on ties and ignores invalid/prelaunch observations', () => {
    const f = feed(); f.currentLevel = 1000;
    f.series.push({ d: '2026-11-18', v: 9999 }, { d: 'invalid', v: 1 }, { d: '2026-12-01', v: NaN }, { d: '2026-12-02', v: 0 });
    expect(heroStats(f).high).toEqual({ d: '2026-11-19', v: 1000 });
  });
  it('keeps stored observations on feed error without treating an error level as live', () => {
    const f = feed(); f.liveError = true;
    const s = heroStats(f); expect(s.stale).toBe(true);
    expect(s.high).toEqual({ d: '2026-11-19', v: 1000 });
    expect(s.held).toHaveLength(4);
  });
  it('handles loading, empty and invalid inputs with no fictional levels or rankings', () => {
    const s = heroStats(null); expect(s.loading).toBe(true); expect(s.high).toBeNull(); expect(s.sleeves.every(c => c.live == null)).toBe(true);
    const f = feed(); f.constituents = []; f.series = []; f.currentLevel = NaN;
    const e = heroStats(f); expect(e.held).toEqual([]); expect(e.rising).toEqual([]); expect(e.low).toBeNull(); expect(e.up).toBe(0);
    expect(heroPrice(null)).toBe('—'); expect(heroChange(null)).toBe('—'); expect(heroBar(null, 0)).toBe(0);
  });
});
