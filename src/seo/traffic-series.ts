export type TrafficDay = { date: string; activeUsers?: number; newUsers?: number; sessions?: number; screenPageViews?: number };
export type TrafficRange = "1" | "7" | "14" | "30" | "all" | "custom";

export function validTrafficDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}

export function trafficWindow(rows: TrafficDay[], range: TrafficRange, start: string, end: string, snapshotEnd: string) {
  const dated = rows.filter((row) => validTrafficDate(row.date)).sort((a, b) => a.date.localeCompare(b.date));
  const latest = validTrafficDate(snapshotEnd) ? snapshotEnd : dated.at(-1)?.date ?? "";
  const to = range === "custom" ? end : latest;
  const from = range === "custom" ? start : range === "all" ? dated[0]?.date ?? "" : validTrafficDate(latest)
    ? new Date(Date.parse(`${latest}T00:00:00Z`) - (Number(range) - 1) * 86_400_000).toISOString().slice(0, 10) : "";
  const error = !validTrafficDate(from) || !validTrafficDate(to) ? "Choose a start and end date." : from > to ? "Start date must be on or before end date." : null;
  return { from, to, error, rows: error ? [] : dated.filter((row) => row.date >= from && row.date <= to) };
}