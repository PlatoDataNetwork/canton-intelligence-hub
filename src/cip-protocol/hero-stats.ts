import { CANDIDATES } from '@/research/cip-basket';
import { CC_ID, registryIdsOf, smallCapIdsOf, targetWeights, INCEPTION_DAY } from '@/research/cip-math';
import type { CipIdx } from './useCipIndexFeed';

export type HeroHolding = { id: string; symbol: string; name: string; target: number | null; weight: number | null; price: number | null; change: number | null };
export type HeroSleeve = { label: string; target: number; live: number | null; count: number | null; note: string; color: string };
export type DailyExtreme = { d: string; v: number };
const finite = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) ? v : null;
const positive = (v: unknown) => { const n = finite(v); return n != null && n > 0 ? n : null; };
const sum = (values: (number | null)[]) => values.every(v => v != null) ? values.reduce<number>((s, v) => s + (v ?? 0), 0) : null;
const validDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

/** Allocate each observed weight between its reset-weight components. Registry tokens
 * can participate in BOTH 40% and 10%; BARD has only the criteria-met component.
 * Verify the whole reset against the shared protocol rule before displaying a split. */
export function heroStats(idx: CipIdx | null) {
  const held: HeroHolding[] = (idx?.constituents ?? []).filter(c => (positive(c['target']) ?? 0) > 0 || (positive(c.units) ?? 0) > 0).map(c => {
    const candidate = CANDIDATES.find(a => a.id === c['id'] || a.symbol === c.symbol);
    return { id: typeof c['id'] === 'string' ? c['id'] : candidate?.id ?? c.symbol, symbol: c.symbol,
      name: typeof c['name'] === 'string' ? c['name'] : candidate?.name ?? c.symbol,
      target: positive(c['target']), weight: finite(c['weight']), price: positive(c.price), change: finite(c.change24h) };
  });
  const cc = held.find(c => c.symbol === 'CC') ?? null;
  const registry = new Set(registryIdsOf(CANDIDATES));
  const small = new Set(smallCapIdsOf(CANDIDATES));
  const ids = held.map(c => c.id);
  const expected = targetWeights(ids, registry, small);
  const reliable = held.length > 0 && held.every(c => CANDIDATES.some(a => a.id === c.id) && c.target != null && Math.abs(c.target - (expected[c.id] ?? 0)) < 1e-8);
  const other = held.filter(c => c.id !== CC_ID && !small.has(c.id));
  const smallHeld = held.filter(c => small.has(c.id));
  const regHeld = other.filter(c => registry.has(c.id));
  const smallTarget = sum(smallHeld.map(c => expected[c.id] ?? null)) ?? 0;
  const regTarget = regHeld.length ? 0.1 - smallTarget : 0;
  const baseTarget = other.length ? (0.5 - smallTarget - regTarget) / other.length : 0;
  const criteriaLive = sum(other.map(c => c.weight != null && c.target ? c.weight * baseTarget / c.target : null));
  const otherLive = sum(held.filter(c => small.has(c.id) || (c.id !== CC_ID && registry.has(c.id) && regTarget > 0)).map(c => {
    const component = small.has(c.id) ? c.target : regTarget / regHeld.length;
    return c.weight != null && c.target && component != null ? c.weight * component / c.target : null;
  }));
  const sleeves: HeroSleeve[] = [
    { label: 'Canton Coin', target: 0.5, live: cc?.weight ?? null, count: idx ? (cc ? 1 : 0) : null, note: 'The anchor · half the basket', color: 'var(--primary)' },
    { label: 'Criteria-met tokens', target: 0.4, live: reliable ? criteriaLive : null, count: reliable ? other.length : null, note: 'Screened Registry + partner tokens', color: 'var(--cip-neon-2, #22e6ff)' },
    { label: 'Other registered', target: 0.1, live: reliable ? otherLive : null, count: reliable ? smallHeld.length + (regTarget > 0 ? regHeld.length : 0) : null, note: 'Registry allocation + named small caps', color: 'var(--cip-neon-6, #a06bff)' },
  ];
  const countable = held.filter(c => c.change != null);
  const rankable = held.filter(c => c.symbol !== 'CC' && c.price != null && c.change != null);
  const tie = (a: HeroHolding, b: HeroHolding) => a.symbol.localeCompare(b.symbol) || a.id.localeCompare(b.id);
  const rising = rankable.filter(c => (c.change ?? 0) > 0).sort((a, b) => (b.change ?? 0) - (a.change ?? 0) || tie(a, b)).slice(0, 4);
  const falling = rankable.filter(c => (c.change ?? 0) < 0).sort((a, b) => (a.change ?? 0) - (b.change ?? 0) || tie(a, b)).slice(0, 4);
  const largestMove = Math.max(0, ...[...rising, ...falling].map(c => Math.abs(c.change ?? 0)));
  const daily = (idx?.series ?? []).filter(p => validDay(p.d) && p.d >= INCEPTION_DAY && positive(p.v) != null);
  const liveDay = idx?.generated.slice(0, 10) ?? '';
  if (idx && !idx.liveError && validDay(liveDay) && liveDay >= INCEPTION_DAY && positive(idx.currentLevel) != null) daily.push({ d: liveDay, v: idx.currentLevel });
  const extreme = (direction: 1 | -1): DailyExtreme | null => [...daily].sort((a, b) => direction * (a.v - b.v) || a.d.localeCompare(b.d))[0] ?? null;
  return { held, cc, sleeves, reliable, rising, falling, largestMove, up: countable.filter(c => (c.change ?? 0) > 0).length,
    down: countable.filter(c => (c.change ?? 0) < 0).length, high: extreme(-1), low: extreme(1), loading: idx == null, stale: !!idx?.liveError };
}
export type HeroStats = ReturnType<typeof heroStats>;
export const heroPrice = (v: number | null) => v == null ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: v < 1 ? 4 : 6 });
export const heroChange = (v: number | null) => v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`;
export const heroLevel = (v: number | undefined) => v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const heroDay = (d: string | undefined) => d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';
export const heroPercent = (v: number | null) => v == null ? '—' : `${(v * 100).toFixed(1)}%`;
export const heroBar = (change: number | null, largest: number) => largest > 0 && change != null ? Math.min(100, Math.abs(change) / largest * 100) : 0;
