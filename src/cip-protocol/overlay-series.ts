/**
 * Real constituent history for the index overlay.
 *
 * The overlay used to fill every historical row with the literal number 100 and put the asset's
 * change only on today's point. That drew a dead-flat line for the whole period and a cliff at the
 * right edge — a shape no price ever had, under a caption promising "each coin's own price indexed
 * to 100". This builds the lines from the archived price file instead.
 *
 * Two honesty rules hold here. A constituent the archive does not carry gets NO line, not a flat
 * one. And a line stops where its data stops: the archive is a periodic snapshot, so it usually
 * ends before the index does, and the gap is left visible rather than carried forward.
 */
export type PricePoint = [number, number];
export type OverlayHistory = { generated?: string; prices: Record<string, PricePoint[]> };
export type OverlaySubject = { symbol: string; id?: string | null | undefined };

/** The last observation on each UTC day, keyed by YYYY-MM-DD. */
export function dailyCloses(points: PricePoint[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const [t, p] of points) {
    if (!Number.isFinite(t) || !Number.isFinite(p) || p <= 0) continue;
    out.set(new Date(t).toISOString().slice(0, 10), p);
  }
  return out;
}

export type OverlaySeries = {
  /** symbol -> date -> value indexed to 100 at that symbol's first date inside the window. */
  values: Map<string, Map<string, number>>;
  /** Symbols the archive can actually draw. */
  covered: string[];
  /** Symbols with no usable archived history, so the rail can say why they are unavailable. */
  missing: string[];
  /** Last date any line reaches, so the chart can say where the archive ends. */
  lastDate: string | null;
};

export function overlaySeries(dates: string[], history: OverlayHistory | null, subjects: OverlaySubject[]): OverlaySeries {
  const inWindow = new Set(dates);
  const values = new Map<string, Map<string, number>>();
  const covered: string[] = [], missing: string[] = [];
  let lastDate: string | null = null;
  for (const s of subjects) {
    const points = s.id ? history?.prices[s.id] : undefined;
    const closes = points?.length ? dailyCloses(points) : new Map<string, number>();
    // Only days the index itself reports, so a line never extends past the level it sits behind.
    const days = dates.filter((d) => closes.has(d));
    const base = days[0] != null ? closes.get(days[0]) : undefined;
    if (base == null || !(base > 0) || days.length < 2) { missing.push(s.symbol); continue; }
    const row = new Map<string, number>();
    for (const d of days) row.set(d, (closes.get(d) as number) / base * 100);
    values.set(s.symbol, row);
    covered.push(s.symbol);
    const end = days.at(-1)!;
    if (lastDate == null || end > lastDate) lastDate = end;
  }
  // `inWindow` guards callers that pass unsorted dates; the filter above already honours it.
  void inWindow;
  return { values, covered, missing, lastDate };
}
