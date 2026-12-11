export const CIPX_RANGES = ["24H", "7D", "30D", "90D", "YTD", "1Y", "All", "Custom"] as const;
export type CipxRange = (typeof CIPX_RANGES)[number];
const DAY = 86_400_000;
const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(`${d}T00:00:00Z`));
/** 24H = latest mark plus the previous stored close. Others: inclusive UTC date window ending at the latest observation; Custom uses the given dates. */
export function cipxWindow<T extends Record<string, unknown>>(rows: T[], range: CipxRange, start = "", end = ""): { rows: T[]; error: string | null } {
  const dated = rows.filter((r) => valid(String(r["date"])));
  const last = dated.at(-1);
  if (!last) return { rows: [], error: null };
  const endMs = Date.parse(`${String(last["date"])}T00:00:00Z`);
  if (range === "24H") return { rows: dated.slice(-2), error: null };
  let from = -Infinity, to = endMs;
  if (range === "Custom") {
    if (!valid(start) || !valid(end)) return { rows: [], error: "Choose a start and end date." };
    if (start > end) return { rows: [], error: "Start date must be on or before end date." };
    from = Date.parse(`${start}T00:00:00Z`); to = Date.parse(`${end}T00:00:00Z`);
  } else if (range === "YTD") from = Date.UTC(new Date(endMs).getUTCFullYear(), 0, 1);
  else if (range !== "All") from = endMs - ({ "7D": 7, "30D": 30, "90D": 90, "1Y": 365 }[range]) * DAY;
  return { rows: dated.filter((r) => { const t = Date.parse(`${String(r["date"])}T00:00:00Z`); return t >= from && t <= to; }), error: null };
}
