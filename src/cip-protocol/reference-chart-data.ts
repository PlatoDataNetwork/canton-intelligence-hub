export const REFERENCE_RANGES = ["1 Day", "7D", "30D", "90D", "All"] as const;
export type PricePoint = [number, number];
export function referenceChartData(series: Record<string, PricePoint[]>, symbols: string[], range: string, compare: boolean) {
  const maps = symbols.map((symbol) => new Map((series[symbol] ?? []).filter(([t, p]) => Number.isFinite(t) && Number.isFinite(p) && p > 0)));
  const first = maps[0];
  if (!first) return [];
  const times = [...first.keys()].filter((t) => maps.every((m) => m.has(t))).sort((a, b) => a - b);
  const end = times.at(-1) ?? 0;
  const days = range === "All" ? Infinity : range === "1 Day" ? 1 : parseInt(range, 10);
  const window = times.filter((t) => t >= end - days * 86400000);
  const start = window[0];
  if (start == null) return [];
  return window.map((time) => {
    const row: Record<string, number> = { time };
    symbols.forEach((symbol, i) => {
      const price = maps[i]?.get(time), base = maps[i]?.get(start);
      if (price != null && base != null) row[symbol] = compare ? price / base * 100 : price;
    });
    return row;
  });
}