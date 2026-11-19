import { useEffect, useMemo, useRef, useState } from "react";
import { bollinger, candles, ema, macd, rsi, sma, type Pt } from "./ta";

export type Tick = { ts: string; pure: number | null; extended: number | null };
type Key = "pure" | "extended";
const UP = "#22c55e", DOWN = "#ef4444", LIME = "#e6ff6a";
const INTERVALS = [["1m", 60], ["5m", 300], ["15m", 900], ["1H", 3600], ["4H", 14400], ["1D", 86400]] as const;
const STUDIES = [["sma", "SMA 20"], ["ema", "EMA 50"], ["bb", "Bollinger"], ["rsi", "RSI 14"], ["macd", "MACD"], ["cmp", "Compare"]] as const;
type Study = (typeof STUDIES)[number][0];

export function TAChart({ series, ticks, live }: { series: Record<Key, { d: string; v: number }[]>; ticks: Tick[]; live: Record<Key, number | null> }) {
  const el = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState<Key>("extended");
  const [kind, setKind] = useState<"candles" | "line" | "area">("candles");
  const [iv, setIv] = useState(300);
  const [on, setOn] = useState<Set<Study>>(new Set(["sma", "bb", "rsi"]));
  const pts = (k: Key): Pt[] => {
    const p: Pt[] = series[k].map((s) => ({ t: Date.parse(s.d + "T00:00:00Z") / 1000, v: s.v }));
    for (const t of ticks) if (t[k] != null) p.push({ t: Date.parse(t.ts) / 1000, v: Number(t[k]) });
    if (live[k]) p.push({ t: Math.floor(Date.now() / 1000), v: live[k]! });
    return p;
  };
  const data = useMemo(() => ({ main: candles(pts(key), iv), other: candles(pts(key === "pure" ? "extended" : "pure"), iv) }), [series, ticks, live, key, iv]);

  useEffect(() => {
    if (!el.current) return;
    let chart: any, alive = true;
    import("lightweight-charts").then((L) => {
      if (!alive || !el.current) return;
      chart = L.createChart(el.current, {
        autoSize: true, layout: { background: { color: "transparent" }, textColor: "#9a9aa3", fontFamily: "Inter, sans-serif", panes: { separatorColor: "#2a2a2f" } },
        grid: { vertLines: { color: "rgba(255,255,255,.04)" }, horzLines: { color: "rgba(255,255,255,.05)" } },
        crosshair: { mode: L.CrosshairMode.Normal }, rightPriceScale: { borderColor: "#2a2a2f" },
        timeScale: { borderColor: "#2a2a2f", timeVisible: true, secondsVisible: false },
      });
      const c = data.main, closes = c.map((x) => x.close), T = (i: number) => c[i]!.time as any;
      const line = (vals: (number | null)[], color: string, pane = 0, w = 1) => chart.addSeries(L.LineSeries, { color, lineWidth: w, priceLineVisible: false, lastValueVisible: false }, pane).setData(vals.flatMap((v, i) => (v == null ? [] : [{ time: T(i), value: v }])));
      if (kind === "candles") chart.addSeries(L.CandlestickSeries, { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }).setData(c);
      else {
        const up = closes.length < 2 || closes.at(-1)! >= closes[0]!;
        const col = up ? UP : DOWN, d = c.map((x) => ({ time: x.time, value: x.close }));
        if (kind === "area") chart.addSeries(L.AreaSeries, { lineColor: col, topColor: col + "55", bottomColor: col + "05", lineWidth: 2 }).setData(d);
        else chart.addSeries(L.LineSeries, { color: col, lineWidth: 2 }).setData(d);
      }
      if (on.has("sma")) line(sma(closes, 20), LIME);
      if (on.has("ema")) line(ema(closes, 50), "#60a5fa");
      if (on.has("bb")) { const b = bollinger(closes); line(b.map((x) => x?.up ?? null), "#a78bfa"); line(b.map((x) => x?.mid ?? null), "#a78bfa80"); line(b.map((x) => x?.lo ?? null), "#a78bfa"); }
      if (on.has("cmp")) chart.addSeries(L.LineSeries, { color: "#f2f2ee", lineWidth: 1, lineStyle: 2, priceLineVisible: false, title: key === "pure" ? "Extended" : "Pure" }).setData(data.other.map((x) => ({ time: x.time, value: x.close })));
      let pane = 1;
      if (on.has("rsi")) { const p = pane++; line(rsi(closes), LIME, p, 1.5); const s = chart.panes()[p]?.getSeries()[0]; s?.createPriceLine({ price: 70, color: DOWN, lineStyle: 2, axisLabelVisible: false }); s?.createPriceLine({ price: 30, color: UP, lineStyle: 2, axisLabelVisible: false }); }
      if (on.has("macd")) { const p = pane++, m = macd(closes); chart.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, p).setData(m.map((x, i) => ({ time: T(i), value: x.hist, color: x.hist >= 0 ? UP + "aa" : DOWN + "aa" }))); line(m.map((x) => x.macd), "#60a5fa", p); line(m.map((x) => x.signal), "#f59e0b", p); }
      chart.panes().forEach((pn: any, i: number) => i && pn.setHeight(110));
      chart.timeScale().fitContent();
    });
    return () => { alive = false; chart?.remove(); };
  }, [data, kind, on]);

  const btn = (active: boolean) => `rounded-md px-2.5 py-1 text-xs font-medium transition ${active ? "bg-[var(--blue)] text-[#0b0b0c]" : "text-[var(--ink3)] hover:text-[var(--ink)] hover:bg-[var(--panel2)]"}`;
  const toggle = (s: Study) => setOn((o) => { const n = new Set(o); n.has(s) ? n.delete(s) : n.add(s); return n; });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-[var(--line)] p-0.5">{(["extended", "pure"] as Key[]).map((k) => <button key={k} className={btn(key === k)} onClick={() => setKey(k)}>{k === "pure" ? "Pure Play" : "Extended Play"}</button>)}</div>
        <div className="flex rounded-lg border border-[var(--line)] p-0.5">{INTERVALS.map(([l, s]) => <button key={l} className={btn(iv === s)} onClick={() => setIv(s)}>{l}</button>)}</div>
        <div className="flex rounded-lg border border-[var(--line)] p-0.5">{(["candles", "line", "area"] as const).map((k) => <button key={k} className={btn(kind === k)} onClick={() => setKind(k)}>{k[0]!.toUpperCase() + k.slice(1)}</button>)}</div>
        <div className="flex flex-wrap rounded-lg border border-[var(--line)] p-0.5">{STUDIES.map(([s, l]) => <button key={s} className={btn(on.has(s))} onClick={() => toggle(s)}>{l}</button>)}</div>
      </div>
      <div ref={el} className="mt-3 w-full" style={{ height: 380 + (on.has("rsi") ? 110 : 0) + (on.has("macd") ? 110 : 0) }} />
      <p className="mt-2 text-xs text-[var(--ink3)]">Built only from observed index levels: daily rebalance closes plus live marks recorded each minute. Indicators need enough bars to appear; choose a shorter interval while history builds.</p>
    </div>
  );
}
