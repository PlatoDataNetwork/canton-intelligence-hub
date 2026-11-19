import { useEffect, useMemo, useRef, useState } from "react";
import { bollinger, candles, rsi, sma, type Pt } from "./ta";

export type Tick = { ts: string; pure: number | null; extended: number | null };
export type Asset = { id: string; symbol: string; name: string };
type Key = "pure" | "extended";
const UP = "#22c55e", DOWN = "#ef4444", LIME = "#e6ff6a";
const INTERVALS = [["1m", 60], ["5m", 300], ["15m", 900], ["1H", 3600], ["4H", 14400], ["1D", 86400]] as const;
/** Exactly three studies: trend (SMA), volatility (Bollinger) and momentum (RSI). */
const STUDIES = [["sma", "SMA 20"], ["bb", "Bollinger 20,2"], ["rsi", "RSI 14"]] as const;
type Study = (typeof STUDIES)[number][0];

/** Published constituent prices; the finest resolution the provider gives for each interval. */
const tokenUrl = (id: string, iv: number) => iv <= 900 ? `/api/public/market-data?id=${id}&kind=intraday&days=1` : iv < 86400 ? `/api/public/market-data?id=${id}&kind=intraday&days=30` : `/api/public/market-data?id=${id}&kind=chart&days=365`;

export function TAChart({ series, ticks, live, assets }: { series: Record<Key, { d: string; v: number }[]>; ticks: Tick[]; live: Record<Key, number | null>; assets: Asset[] }) {
  const el = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const [sel, setSel] = useState<string>("extended");
  const [kind, setKind] = useState<"candles" | "line" | "area">("candles");
  const [iv, setIv] = useState(300);
  const [on, setOn] = useState<Set<Study>>(new Set(["sma", "bb", "rsi"]));
  const [tok, setTok] = useState<{ key: string; pts: Pt[] } | null>(null);
  const [tokErr, setTokErr] = useState(false);
  const [hover, setHover] = useState<{ o: number; h: number; l: number; c: number } | null>(null);
  const isIndex = sel === "pure" || sel === "extended";
  const tokKey = isIndex ? "" : tokenUrl(sel, iv);

  useEffect(() => {
    if (isIndex) return;
    let alive = true; setTokErr(false);
    fetch(tokKey).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { prices?: [number, number][] }) => {
      if (!alive) return;
      const pts = (d.prices ?? []).filter((p) => p[1] > 0).map(([t, v]) => ({ t: Math.floor(t / 1000), v }));
      if (!pts.length) throw new Error();
      setTok({ key: tokKey, pts });
    }).catch(() => alive && setTokErr(true));
    return () => { alive = false; };
  }, [tokKey, isIndex]);

  const main = useMemo(() => {
    if (!isIndex) return tok?.key === tokKey ? candles(tok.pts, iv) : [];
    const k = sel as Key;
    const p: Pt[] = series[k].map((s) => ({ t: Date.parse(s.d + "T00:00:00Z") / 1000, v: s.v }));
    for (const t of ticks) if (t[k] != null) p.push({ t: Date.parse(t.ts) / 1000, v: Number(t[k]) });
    if (live[k]) p.push({ t: Math.floor(Date.now() / 1000), v: live[k]! });
    return candles(p, iv);
  }, [series, ticks, live, sel, iv, tok, tokKey, isIndex]);

  useEffect(() => {
    if (!el.current || !main.length) return;
    let chart: any, alive = true;
    import("lightweight-charts").then((L) => {
      if (!alive || !el.current) return;
      chart = L.createChart(el.current, {
        autoSize: true, layout: { background: { color: "transparent" }, textColor: "#9a9aa3", fontFamily: "Inter, sans-serif", panes: { separatorColor: "#2a2a2f" } },
        grid: { vertLines: { color: "rgba(255,255,255,.04)" }, horzLines: { color: "rgba(255,255,255,.05)" } },
        crosshair: { mode: L.CrosshairMode.Normal }, rightPriceScale: { borderColor: "#2a2a2f" },
        timeScale: { borderColor: "#2a2a2f", timeVisible: iv < 86400, secondsVisible: false },
        localization: { priceFormatter: (p: number) => (Math.abs(p) >= 100 ? p.toFixed(2) : Math.abs(p) >= 1 ? p.toFixed(4) : p.toPrecision(4)) },
      });
      chartRef.current = chart;
      const c = main, closes = c.map((x) => x.close), T = (i: number) => c[i]!.time as any;
      const line = (vals: (number | null)[], color: string, pane = 0, w = 1) => chart.addSeries(L.LineSeries, { color, lineWidth: w, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pane).setData(vals.flatMap((v, i) => (v == null ? [] : [{ time: T(i), value: v }])));
      let primary: any;
      if (kind === "candles") { primary = chart.addSeries(L.CandlestickSeries, { upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN }); primary.setData(c); }
      else {
        const col = closes.length < 2 || closes.at(-1)! >= closes[0]! ? UP : DOWN, d = c.map((x) => ({ time: x.time, value: x.close }));
        primary = kind === "area" ? chart.addSeries(L.AreaSeries, { lineColor: col, topColor: col + "55", bottomColor: col + "05", lineWidth: 2 }) : chart.addSeries(L.LineSeries, { color: col, lineWidth: 2 });
        primary.setData(d);
      }
      if (on.has("sma")) line(sma(closes, 20), LIME);
      if (on.has("bb")) { const b = bollinger(closes); line(b.map((x) => x?.up ?? null), "#a78bfa"); line(b.map((x) => x?.mid ?? null), "#a78bfa80"); line(b.map((x) => x?.lo ?? null), "#a78bfa"); }
      if (on.has("rsi")) { line(rsi(closes), LIME, 1, 1.5); const s = chart.panes()[1]?.getSeries()[0]; s?.createPriceLine({ price: 70, color: DOWN, lineStyle: 2, axisLabelVisible: false }); s?.createPriceLine({ price: 30, color: UP, lineStyle: 2, axisLabelVisible: false }); chart.panes()[1]?.setHeight(110); }
      chart.subscribeCrosshairMove((p: any) => { const b = p?.time != null ? c.find((x) => x.time === p.time) : null; setHover(b ? { o: b.open, h: b.high, l: b.low, c: b.close } : null); });
      chart.timeScale().fitContent();
    });
    return () => { alive = false; chartRef.current = null; chart?.remove(); };
  }, [main, kind, on, iv]);

  const zoom = (f: number) => { const ts = chartRef.current?.timeScale(); const r = ts?.getVisibleLogicalRange(); if (!r) return; const mid = (r.from + r.to) / 2, half = Math.max(5, ((r.to - r.from) / 2) * f); ts.setVisibleLogicalRange({ from: mid - half, to: mid + half }); };
  const btn = (active: boolean) => `rounded-md px-2.5 py-1 text-xs font-medium transition ${active ? "bg-[var(--blue)] text-[#0b0b0c]" : "text-[var(--ink3)] hover:text-[var(--ink)] hover:bg-[var(--panel2)]"}`;
  const toggle = (s: Study) => setOn((o) => { const n = new Set(o); n.has(s) ? n.delete(s) : n.add(s); return n; });
  const label = sel === "pure" ? "Canton Pure Play" : sel === "extended" ? "Canton Extended Play" : (() => { const a = assets.find((x) => x.id === sel); return a ? `${a.symbol} · ${a.name}` : sel; })();
  const last = main.at(-1), first = main[0], chg = last && first ? (last.close / first.open - 1) * 100 : null;
  const fmt = (p: number) => (Math.abs(p) >= 100 ? p.toFixed(2) : Math.abs(p) >= 1 ? p.toFixed(4) : p.toPrecision(4));
  const loading = !isIndex && !tokErr && tok?.key !== tokKey;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="ta-asset">Chart</label>
        <select id="ta-asset" value={sel} onChange={(e) => setSel(e.target.value)} className="rounded-lg border border-[var(--line)] bg-[var(--panel2)] px-3 py-1.5 text-sm font-medium text-[var(--ink)]">
          <optgroup label="Indexes"><option value="extended">Canton Extended Play</option><option value="pure">Canton Pure Play</option></optgroup>
          <optgroup label="Constituents">{assets.map((a) => <option key={a.id} value={a.id}>{a.symbol} — {a.name}</option>)}</optgroup>
        </select>
        <div className="flex rounded-lg border border-[var(--line)] p-0.5">{INTERVALS.map(([l, s]) => <button key={l} className={btn(iv === s)} onClick={() => setIv(s)}>{l}</button>)}</div>
        <div className="flex rounded-lg border border-[var(--line)] p-0.5">{(["candles", "line", "area"] as const).map((k) => <button key={k} className={btn(kind === k)} onClick={() => setKind(k)}>{k[0]!.toUpperCase() + k.slice(1)}</button>)}</div>
        <div className="flex flex-wrap rounded-lg border border-[var(--line)] p-0.5">{STUDIES.map(([s, l]) => <button key={s} aria-pressed={on.has(s)} className={btn(on.has(s))} onClick={() => toggle(s)}>{l}</button>)}</div>
        <div className="flex rounded-lg border border-[var(--line)] p-0.5"><button className={btn(false)} onClick={() => zoom(0.6)} aria-label="Zoom in">+</button><button className={btn(false)} onClick={() => zoom(1.6)} aria-label="Zoom out">−</button><button className={btn(false)} onClick={() => chartRef.current?.timeScale().fitContent()}>Reset</button></div>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--ink3)]">
        <b className="text-sm text-[var(--ink)]">{label}</b>
        {last && <span className={`text-sm font-semibold ${(chg ?? 0) >= 0 ? "text-[#22c55e]" : "text-[#ef4444]"}`}>{fmt(last.close)} {chg != null && `(${chg >= 0 ? "+" : ""}${chg.toFixed(2)}% in view)`}</span>}
        {hover && <span>O {fmt(hover.o)} · H {fmt(hover.h)} · L {fmt(hover.l)} · C {fmt(hover.c)}</span>}
      </div>
      <div className="relative mt-2 w-full" style={{ height: 400 + (on.has("rsi") ? 110 : 0) }}>
        <div ref={el} className="absolute inset-0" />
        {(loading || tokErr || !main.length) && <div className="absolute inset-0 grid place-items-center text-sm text-[var(--ink3)]">{tokErr ? "Prices for this token could not be loaded. Try another interval." : loading ? "Loading prices…" : "Not enough observations yet for this interval."}</div>}
      </div>
      <p className="mt-2 text-xs text-[var(--ink3)]">Drag to pan, scroll or pinch to zoom, hover for open/high/low/close. Index charts use only observed index levels (daily closes plus live marks recorded each minute); constituent charts use published market prices (about 5-minute points for 1m–15m, hourly for 1H–4H, daily for 1D).</p>
    </div>
  );
}
