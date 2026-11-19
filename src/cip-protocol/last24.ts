/* Last-24-hours summary of the observed index readings behind the live card.
   Only readings that were actually recorded count; nothing is interpolated. */
export type Pt = { t: number; v: number };

export const DAY_MS = 86_400_000;

export type Last24 = {
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  changePct: number;
  firstT: number;
  lastT: number;
  spanMs: number;
  points: number;
};

/* The first reading inside the window opens it, the live level closes it. */
export function last24Stats(ticks: Pt[], close: number | null, now = Date.now()): Last24 | null {
  const cut = now - DAY_MS;
  const win = ticks
    .filter((p) => Number.isFinite(p.v) && p.t > cut && p.t <= now)
    .sort((a, b) => a.t - b.t);
  if (win.length < 2) return null;
  const first = win[0];
  const last = win[win.length - 1];
  if (!first || !last) return null;
  const open = first.v;
  let high = -Infinity;
  let low = Infinity;
  for (const p of win) {
    if (p.v > high) high = p.v;
    if (p.v < low) low = p.v;
  }
  const cl = close != null && Number.isFinite(close) ? close : last.v;
  const change = cl - open;
  return {
    open,
    high,
    low,
    close: cl,
    change,
    changePct: open !== 0 ? (change / open) * 100 : 0,
    firstT: first.t,
    lastT: last.t,
    spanMs: last.t - first.t,
    points: win.length,
  };
}

/* How much real history the window actually holds, e.g. "6h 04m". */
export function spanLabel(ms: number): string {
  const m = Math.round(ms / 60_000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
