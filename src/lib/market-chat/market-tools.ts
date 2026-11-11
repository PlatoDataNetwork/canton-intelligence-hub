/* Market-data tools the Ask view's model calls. Pure functions over the loaded dataset so they can be
   tested without a model. Every result carries the citation ids the model must quote, in the form
   [collection/id] or [market/<series>@YYYY-MM-DD] for one daily bar. */
import type { Data } from "@/dash/types";

type Bar = [string, number, number, number, number, number];

export type MarketSeries = {
  id: string;
  symbol: string;
  name: string;
  role: string;
  source: string;
  rows: Bar[];
};

const pct = (a: number, b: number) => (a ? Math.round(((b - a) / a) * 10000) / 100 : null);

export function seriesList(data: Data): MarketSeries[] {
  return (data.market as unknown as Record<string, unknown>[])
    .filter((m) => Array.isArray(m["rows"]) && (m["rows"] as unknown[]).length)
    .map((m) => ({
      id: String(m["id"]),
      symbol: String(m["symbol"] ?? m["id"]),
      name: String(m["name"] ?? ""),
      role: String(m["role"] ?? ""),
      source: String(m["source"] ?? ""),
      rows: (m["rows"] as Bar[]).slice().sort((a, b) => a[0].localeCompare(b[0])),
    }));
}

export function findSeries(data: Data, symbol: string) {
  const s = symbol.trim().toLowerCase();
  return seriesList(data).find((m) => m.id.toLowerCase() === s || m.symbol.toLowerCase() === s);
}

const inRange = (rows: Bar[], from: string | null, to: string | null) =>
  rows.filter((r) => (!from || r[0] >= from) && (!to || r[0] <= to));

/** Summary of one series over a window, with a sampled close line short enough for a prompt. */
export function priceWindow(data: Data, symbol: string, from: string | null, to: string | null) {
  const m = findSeries(data, symbol);
  if (!m) return { error: `No market series for "${symbol}". Known: ${seriesList(data).map((s) => s.symbol).join(", ")}` };
  const rows = inRange(m.rows, from, to);
  if (!rows.length) return { error: `No ${m.symbol} bars between ${from ?? "start"} and ${to ?? "end"}.`, firstBar: m.rows[0]?.[0], lastBar: m.rows.at(-1)?.[0] };
  const first = rows[0]!;
  const last = rows.at(-1)!;
  const hi = rows.reduce((a, r) => (r[2] > a[2] ? r : a));
  const lo = rows.reduce((a, r) => (r[3] < a[3] ? r : a));
  const step = Math.max(1, Math.ceil(rows.length / 60));
  const sampled = rows.filter((_, i) => i % step === 0 || i === rows.length - 1);
  return {
    cite: `market/${m.id}`,
    symbol: m.symbol,
    name: m.name,
    role: m.role,
    source: m.source,
    from: first[0],
    to: last[0],
    tradingDays: rows.length,
    firstClose: first[4],
    lastClose: last[4],
    changePct: pct(first[4], last[4]),
    high: { date: hi[0], value: hi[2], cite: `market/${m.id}@${hi[0]}` },
    low: { date: lo[0], value: lo[3], cite: `market/${m.id}@${lo[0]}` },
    avgVolume: Math.round(rows.reduce((a, r) => a + r[5], 0) / rows.length),
    closes: sampled.map((r) => ({ date: r[0], close: r[4], volume: r[5] })),
  };
}

/** The largest one-day moves in a window, with volume against the prior 20 sessions. */
export function biggestMoves(data: Data, symbol: string, from: string | null, to: string | null, limit: number | null) {
  const m = findSeries(data, symbol);
  if (!m) return { error: `No market series for "${symbol}".` };
  const moves = m.rows
    .map((r, i) => {
      if (i === 0) return null;
      const prev = m.rows[i - 1]!;
      const window = m.rows.slice(Math.max(0, i - 20), i);
      const avg = window.reduce((a, x) => a + x[5], 0) / (window.length || 1);
      return {
        date: r[0],
        prevClose: prev[4],
        close: r[4],
        changePct: pct(prev[4], r[4]),
        volume: r[5],
        volumeVs20d: avg ? Math.round((r[5] / avg) * 10) / 10 : null,
        cite: `market/${m.id}@${r[0]}`,
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x && (!from || x.date >= from) && (!to || x.date <= to))
    .sort((a, b) => Math.abs(b.changePct ?? 0) - Math.abs(a.changePct ?? 0))
    .slice(0, Math.min(Math.max(limit ?? 8, 1), 20));
  return { symbol: m.symbol, source: m.source, moves };
}

/** Every series' return over the same window: the benchmark and peers beside FGC. */
export function compareReturns(data: Data, from: string | null, to: string | null) {
  return {
    series: seriesList(data).map((m) => {
      const rows = inRange(m.rows, from, to);
      const first = rows[0];
      const last = rows.at(-1);
      return {
        symbol: m.symbol,
        role: m.role,
        cite: `market/${m.id}`,
        from: first?.[0] ?? null,
        to: last?.[0] ?? null,
        changePct: first && last ? pct(first[4], last[4]) : null,
      };
    }),
  };
}

type Ev = { collection: string; id: string; date: string; title: string; note: string; url: string | null };

export function datedRecords(data: Data): Ev[] {
  const take = (collection: "intel_events" | "events" | "timeline") =>
    (data[collection] as unknown as Record<string, unknown>[]).map((r) => ({
      collection,
      id: String(r["id"]),
      date: String(r["date"] ?? r["start"] ?? ""),
      title: String(r["title"] ?? r["name"] ?? r["id"]),
      note: String(r["note"] ?? r["detail"] ?? "").slice(0, 600),
      url: typeof r["url"] === "string" ? (r["url"] as string) : null,
    }));
  return [...take("intel_events"), ...take("events"), ...take("timeline")].filter((e) => /^\d{4}-\d{2}-\d{2}/.test(e.date));
}

/** Dated company, filing and campaign records near a window or matching words. */
export function findEvents(data: Data, from: string | null, to: string | null, query: string | null) {
  const words = (query ?? "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const events = datedRecords(data)
    .filter((e) => (!from || e.date >= from) && (!to || e.date <= to))
    .filter((e) => !words.length || words.some((w) => `${e.title} ${e.note}`.toLowerCase().includes(w)))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 30)
    .map((e) => ({ ...e, cite: `${e.collection}/${e.id}` }));
  return { count: events.length, events };
}

/** What the model is told up front: which series exist and how far they run. */
export function dataOutline(data: Data) {
  return seriesList(data)
    .map((m) => `- ${m.symbol} (${m.role}, cite market/${m.id}): ${m.rows[0]?.[0]} to ${m.rows.at(-1)?.[0]}, last close ${m.rows.at(-1)?.[4]}`)
    .join("\n");
}
