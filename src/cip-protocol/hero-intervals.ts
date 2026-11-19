/* Chart resolution for the live index card: one point per interval window. */
export const INTERVALS = [
  { key: "15s", label: "15s", ms: 15_000, caption: "15-second interval" },
  { key: "1m", label: "1 min", ms: 60_000, caption: "1-minute interval" },
  { key: "1h", label: "1 hour", ms: 3_600_000, caption: "hourly interval" },
  { key: "1d", label: "1 day", ms: 86_400_000, caption: "daily interval" },
] as const;

export type IvKey = (typeof INTERVALS)[number]["key"];
export type Pt = { t: number; v: number };

/* One point per window: the last observed reading inside it, oldest window first. */
export function bucketPoints(ticks: Pt[], ms: number): { t: number; v: number }[] {
  const m = new Map<number, number>();
  for (const p of [...ticks].sort((a, b) => a.t - b.t)) {
    if (Number.isFinite(p.v)) m.set(Math.floor(p.t / ms) * ms, p.v);
  }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, v }));
}
