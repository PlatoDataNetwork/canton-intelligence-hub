import { startedOn } from "./start-date";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CANDIDATES } from "@/research/cip-basket";
import { Activity, Download, GitCompareArrows, Scale } from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ChevronDown } from "lucide-react";
import { CIP } from "./cip";
import { exportCipObservation } from "./cipPresentation";
import { useLiveCip, type LiveCip } from "./useLiveCip";
import { chartAxis, chartTooltip, chartTooltipProps } from "./chartTheme";
import "./index-chart.css";
import { CIPX_RANGES, cipxWindow, type CipxRange } from "./cipx-range";
import { OVERLAY_PRESETS, PRESET_COPY, matchesPreset, overlayPicks, type OverlayPreset } from "./overlay-picks";
import { overlaySeries, type OverlayHistory } from "./overlay-series";

const axis = chartAxis;
export { chartAxis, chartTooltip };

export function downloadObservation() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(exportCipObservation(), null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "cip-inception-observation.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function CipIndexCharts({ showContribution = true }: { showContribution?: boolean } = {}) {
  const [range, setRange] = useState<CipxRange>("All");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [compare, setCompare] = useState(false);
  const [enabled, setEnabled] = useState<string[]>([]);
  const live = useLiveCip();
  const assets = useMemo(() => (live?.constituents ?? []).filter((c) => (c.units ?? 0) > 0).map((c, i) => ({ symbol: c.symbol, name: c.name ?? c.symbol, color: i === 0 ? "var(--primary)" : `var(--cip-chart-${(i - 1) % 6 + 1})`, chg: c.changeSinceInception, weight: c.weight ?? c.target ?? null, id: c.id ?? CANDIDATES.find((x) => x.symbol === c.symbol)?.id ?? null })), [live]);
  const [history, setHistory] = useState<OverlayHistory | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch("/canton/data/canton-index-history.json", { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => { if (v?.prices) setHistory(v as OverlayHistory); })
      .catch(() => {});
    return () => stop.abort();
  }, []);
  const daily = useMemo(() => live?.series ?? [{ d: CIP.inception, v: CIP.base }], [live]);
  /**
   * Constituent lines come from the archived price file, drawn only on the days it actually
   * carries. A constituent it does not cover gets no line and is marked unavailable in the rail;
   * it is never drawn flat at 100, which is what the old filler did.
   */
  const overlay = useMemo(() => overlaySeries(daily.map((p) => p.d), history, assets), [daily, history, assets]);
  const [preset, setPreset] = useState<OverlayPreset>("movers");
  const seeded = useRef(false);
  useEffect(() => {
    // The price archive is fetched separately, so wait for it: seeding while `covered` is still
    // empty would pick nothing and then latch, leaving the chart bare once the archive arrived.
    if (seeded.current || assets.length === 0 || overlay.covered.length === 0) return;
    seeded.current = true;
    setEnabled(overlayPicks(assets.filter((a) => overlay.covered.includes(a.symbol)), "movers"));
  }, [assets, overlay]);
  const applyPreset = (p: OverlayPreset) => { setPreset(p); setEnabled(overlayPicks(assets.filter((a) => overlay.covered.includes(a.symbol)), p)); };
  /** A preset stays lit only while the lines on the chart are still the ones it chose. */
  const livePreset = useMemo(() => { const drawable = assets.filter((a) => overlay.covered.includes(a.symbol)); return OVERLAY_PRESETS.find((p) => matchesPreset(enabled, drawable, p)) ?? null; }, [enabled, assets, overlay]);
  const [query, setQuery] = useState("");
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const allRows = useMemo(() => {
    const out: Record<string, number | string | null>[] = daily.map((p) => ({
      date: p.d, value: p.v,
      ...Object.fromEntries(assets.map((a) => [a.symbol, overlay.values.get(a.symbol)?.get(p.d) ?? null])),
    }));
    if (live && !live.liveError && Number.isFinite(live.currentLevel)) {
      const today = live.generated.slice(0, 10);
      const last = out.at(-1);
      const point = { ...(last?.["date"] === today ? last : {}), date: today, value: live.currentLevel } as Record<string, number | string | null>;
      if (last?.["date"] === today) out[out.length - 1] = point; else out.push(point);
    }
    return out;
  }, [live, assets, daily, overlay]);
  const win = useMemo(() => cipxWindow(allRows, range, start, end), [allRows, range, start, end]);
  const rows = win.rows;
  const level = live?.currentLevel ?? CIP.base;
  const values = rows.length ? rows.map((r) => Number(r["value"])) : [level];
  const first = values[0] ?? level, periodChg = first ? (values.at(-1)! / first - 1) * 100 : 0;
  const low = Math.min(...values);
  const high = Math.max(...values);
  let peak = -Infinity, dd = 0; for (const v of values) { peak = Math.max(peak, v); dd = Math.min(dd, v / peak - 1); }
  const prev = rows.length > 1 ? Number(rows[rows.length - 2]?.["value"]) : null;
  const ch = Math.abs(level / CIP.base - 1) < 5e-5 ? 0 : (level / CIP.base - 1) * 100;
  const pad = (lo: number, hi: number, m: number) => [Math.floor(Math.min(lo, hi) - m), Math.ceil(Math.max(lo, hi) + m)];
  const idxDomain = pad(Math.min(...values), Math.max(...values), Math.max(10, (Math.max(...values) - Math.min(...values)) * 0.15));
  const cmpVals = rows.flatMap((r) => assets.filter((a) => enabled.includes(a.symbol)).map((a) => Number(r[a.symbol])).filter(Number.isFinite));
  const cmpDomain = cmpVals.length ? pad(Math.min(...cmpVals), Math.max(...cmpVals), 2) : [95, 105];
  const toggle = (symbol: string) => setEnabled((current) => current.includes(symbol) ? current.filter((s) => s !== symbol) : [...current, symbol]);
  const dateLabel = (v: string) => new Date(v + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return <div className="space-y-6">
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6" data-testid="cipx-index-chart">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold">CIPX Index · Ecosystem benchmark</h3><p className="mt-1 text-xs text-muted-foreground">Observed daily levels · inception {startedOn()}</p><div className="mt-2 flex flex-wrap items-center gap-3"><span className="text-3xl font-bold tabular-nums sm:text-4xl">{fmt(level)}</span>{live ? <Badge variant="outline">{live.liveError ? "Last stored level" : "Live intraday"}</Badge> : <span data-loading="" />}{live && <span className={`text-sm font-semibold tabular-nums ${ch >= 0 ? "text-primary" : "text-destructive"}`}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}% since inception</span>}</div><p className="mt-2 max-w-3xl text-xs text-muted-foreground">50% Canton Coin + 50% ecosystem · base 1,000 · daily reset at 00:00 UTC. Daily closes from stored observations; the last point is today's live mark{live ? ` (updated ${new Date(live.generated).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })})` : ""}.</p></div><Button size="icon" variant="outline" aria-label="Export Canton index observation" title="Export observation" onClick={downloadObservation}><Download className="h-4 w-4" /></Button></div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="order-2 flex min-w-0 flex-wrap items-center gap-3">
          <label className="flex shrink-0 items-center gap-2 text-xs"><GitCompareArrows className="hidden h-4 w-4 text-muted-foreground sm:block" /><Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare constituents" />Compare</label>
          {compare && <Popover><PopoverTrigger asChild><Button size="sm" variant="outline" className="min-w-0"><span className="truncate">{enabled.length ? `${enabled.length} of ${assets.length} constituents` : "Choose constituents"}</span><ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0" /></Button></PopoverTrigger>
            <PopoverContent align="start" className="cip-chart-menu w-72 p-2">
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search constituents…" className="h-8 text-xs" />
              <div className="mt-2 flex justify-between px-1 text-[11px]"><button className="text-primary" onClick={() => setEnabled(assets.map((a) => a.symbol))}>Select all</button><button className="text-muted-foreground" onClick={() => setEnabled([])}>Clear</button></div>
              <div className="mt-1 max-h-64 overflow-y-auto">{assets.filter((a) => `${a.symbol} ${a.name}`.toLowerCase().includes(query.toLowerCase())).map((a) => <label key={a.symbol} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-xs hover:bg-muted"><Checkbox checked={enabled.includes(a.symbol)} onCheckedChange={() => toggle(a.symbol)} /><span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: a.color }} /><span className="font-semibold">{a.symbol}</span><span className="min-w-0 flex-1 truncate text-muted-foreground">{a.name}</span>{Number.isFinite(a.chg as number) && <span className="tabular-nums" style={{ color: (a.chg as number) >= 0 ? "#e6ff6a" : "#ef4444" }}>{(a.chg as number) >= 0 ? "+" : ""}{(a.chg as number).toFixed(2)}%</span>}</label>)}</div>
            </PopoverContent></Popover>}
        </div>
        <div role="group" aria-label="CIPX time range" className="order-1 flex flex-wrap gap-1">{CIPX_RANGES.map((r) => <Button size="sm" className="h-7 px-2.5 text-xs" variant={range === r ? "secondary" : "ghost"} key={r} onClick={() => { if (r === "Custom" && !start) { setStart(String(allRows[0]?.["date"] ?? "")); setEnd(String(allRows.at(-1)?.["date"] ?? "")); } setRange(r); }} aria-pressed={range === r}>{r}</Button>)}</div>
      </div>
      {range === "Custom" && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><label className="flex items-center gap-2">From<Input type="date" value={start} min={String(allRows[0]?.["date"] ?? "")} max={end || undefined} onChange={(e) => setStart(e.target.value)} className="h-8 w-40 text-xs" aria-label="Start date" /></label><label className="flex items-center gap-2">To<Input type="date" value={end} min={start || undefined} max={String(allRows.at(-1)?.["date"] ?? "")} onChange={(e) => setEnd(e.target.value)} className="h-8 w-40 text-xs" aria-label="End date" /></label>{win.error && <span className="text-destructive">{win.error}</span>}</div>}
      <p className="mt-3 text-xs text-muted-foreground">{rows.length ? <>Showing <span className="font-semibold text-foreground">{dateLabel(String(rows[0]?.["date"]))} – {dateLabel(String(rows.at(-1)?.["date"]))}</span> · {rows.length} observation{rows.length === 1 ? "" : "s"} · <span className={periodChg >= 0 ? "font-semibold text-primary" : "font-semibold text-destructive"}>{periodChg >= 0 ? "+" : ""}{periodChg.toFixed(2)}% in range</span></> : "No observations in this range."}</p>
      {compare && assets.length > 0 && <div className="cipx-rail mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-2 text-xs font-semibold"><span className="h-0.5 w-5 bg-primary" />CIPX Index · points</span>
          <span className="text-[11px] text-muted-foreground">overlay, each indexed to 100 —</span>
          <div role="group" aria-label="Overlay preset" className="flex flex-wrap gap-1">
            {OVERLAY_PRESETS.map((p) => <button key={p} type="button" onClick={() => applyPreset(p)} aria-pressed={livePreset === p} title={PRESET_COPY[p][1]} className={`cipx-preset${livePreset === p ? " on" : ""}`}>{PRESET_COPY[p][0]}</button>)}
            <button type="button" onClick={() => setEnabled([])} className="cipx-preset" aria-pressed={enabled.length === 0}>None</button>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">{enabled.length === 0 ? "No constituents overlaid — pick any below, or choose a set above." : livePreset ? PRESET_COPY[livePreset][1] : `${enabled.length} hand-picked constituent${enabled.length === 1 ? "" : "s"} overlaid.`}{overlay.missing.length > 0 && ` The price archive covers ${overlay.covered.length} of ${assets.length} holdings${overlay.lastDate ? ` to ${dateLabel(overlay.lastDate)}` : ""}; the rest are dimmed because there is no history to draw.`}</p>
        <div className="cipx-chips mt-2" role="group" aria-label="Constituents to overlay">
          {assets.map((a) => { const on = enabled.includes(a.symbol); const c = a.chg as number; const drawable = overlay.covered.includes(a.symbol);
            return <button key={a.symbol} type="button" disabled={!drawable} onClick={() => { toggle(a.symbol); setPreset("movers"); }} aria-pressed={on && drawable} title={drawable ? `${a.name}${Number.isFinite(c) ? ` · ${c >= 0 ? "+" : ""}${c.toFixed(2)}% since inception` : " · no change figure"} — click to ${on ? "remove from" : "add to"} the chart` : `${a.name} · the price archive carries no history for it, so it cannot be drawn`} className={`cipx-chip${on && drawable ? " on" : ""}${drawable ? "" : " off"}`}>
              <span className="cipx-dot" style={on ? { background: a.color } : undefined} />
              <span className="font-semibold">{a.symbol}</span>
              <span className="tabular-nums" style={{ color: Number.isFinite(c) ? (c >= 0 ? "var(--primary)" : "#ef4444") : "var(--muted-foreground)" }}>{Number.isFinite(c) ? `${c >= 0 ? "+" : ""}${c.toFixed(1)}%` : "—"}</span>
            </button>; })}
        </div>
      </div>}
      {!compare && <div className="mt-4 flex flex-wrap gap-4 text-xs"><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-primary" />CIPX Index · points</span></div>}
      <div className="mt-4 h-[300px] min-w-0 w-full sm:h-[360px]" role="img" aria-label={`CIPX index chart, currently ${fmt(level)}`}>
        <ResponsiveContainer width="100%" height="100%"><ComposedChart data={rows} margin={{ top: 10, right: 0, bottom: 4, left: -4 }}>
          <defs><linearGradient id="cip-index-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="date" tick={axis} tickFormatter={dateLabel} axisLine={false} tickLine={false} />
          <YAxis yAxisId="index" domain={idxDomain} tick={axis} axisLine={false} tickLine={false} width={40} />
          {compare && <YAxis yAxisId="compare" orientation="right" domain={cmpDomain} tick={axis} axisLine={false} tickLine={false} width={36} />}
          <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 4" }} {...chartTooltipProps} labelFormatter={(v) => dateLabel(String(v))} formatter={(v: number) => Number(v).toFixed(2)} />
          <ReferenceLine yAxisId="index" y={1000} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
          <Area yAxisId="index" dataKey="value" name="CIPX Index" stroke="var(--primary)" fill="url(#cip-index-fill)" strokeWidth={2} dot={rows.length < 12 ? { r: 3 } : false} activeDot={{ r: 5 }} isAnimationActive={false} />
          {compare && assets.filter((asset) => enabled.includes(asset.symbol)).map((asset) => <Line key={asset.symbol} yAxisId="compare" dataKey={asset.symbol} name={`${asset.symbol} · indexed to 100`} stroke={asset.color} strokeWidth={1.5} dot={rows.length < 12 ? { r: 2 } : false} connectNulls isAnimationActive={false} />)}
        </ComposedChart></ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-5">{[["Index value", fmt(level)], ["Since previous close", prev ? `${level >= prev ? "+" : ""}${((level / prev - 1) * 100).toFixed(2)}%` : "Unavailable"], ["Range change", rows.length > 1 ? `${periodChg >= 0 ? "+" : ""}${periodChg.toFixed(2)}%` : "Insufficient history"], ["Range high · low", `${fmt(high)} · ${fmt(low)}`], ["Max drawdown", rows.length > 1 ? `${dd < -5e-5 ? (dd * 100).toFixed(2) : "0.00"}%` : "Insufficient history"]].map(([label, value]) => <div key={label}><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums">{value}</p></div>)}</div>
      <p className="mt-4 text-[11px] text-muted-foreground">Component lines are each coin's own archived daily price, indexed to 100 at its first day in view; they are not CIPX basket performance. A line stops where the archive stops{history?.generated ? `, last observed ${history.generated}` : ""} — the gap to today is left visible rather than carried forward. The index itself refreshes every 30 seconds.</p>
    </div>
    {showContribution && <WeightedContribution live={live} />}
  </div>;
}

export { CipReferenceChart } from "./CipReferenceChart";
const UP = "#e6ff6a", DOWN = "#ef4444";
/* Live weighted contribution: each holding's index points now, and points gained or lost since the last daily reset. */
function WeightedContribution({ live }: { live: LiveCip | null }) {
  const [view, setView] = useState<"all" | "gainers" | "losers" | "top">("gainers");
  const [q, setQ] = useState("");
  const all = useMemo(() => (live?.constituents ?? []).filter((c) => (c.units ?? 0) > 0 && (c.price ?? 0) > 0 && c.changeSinceInception != null).map((c) => {
    const value = (c.units as number) * (c.price as number);
    const start = value / (1 + (c.changeSinceInception as number) / 100);
    return { symbol: c.symbol, value, weight: live!.currentLevel ? value / live!.currentLevel : 0, target: c.target ?? 0, pts: value - start, ret: c.changeSinceInception as number };
  }).sort((x, y) => y.pts - x.pts), [live]);
  const total = all.reduce((s, r) => s + r.pts, 0);
  const rows = useMemo(() => {
    let out = all.filter((r) => r.symbol.toLowerCase().includes(q.toLowerCase()));
    if (view === "gainers") out = out.filter((r) => r.pts > 0);
    if (view === "losers") out = out.filter((r) => r.pts < 0);
    if (view === "top") out = [...out].sort((x, y) => Math.abs(y.pts) - Math.abs(x.pts)).slice(0, 10).sort((x, y) => y.pts - x.pts);
    return out;
  }, [all, view, q]);
  const f2 = (n: number) => (n >= 0 ? "+" : "−") + Math.abs(n).toFixed(2);
  return <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><Scale className="h-4 w-4" />CIPX Index · weighted contribution (live)</div>
    <div className="mt-2 flex flex-wrap items-baseline gap-3"><span className="text-3xl font-bold tabular-nums" style={{ color: all.length ? (total >= 0 ? UP : DOWN) : undefined }}>{all.length ? `${f2(total)} points` : "—"}</span><Badge variant="outline">{all.length ? `${all.length} holdings · since last reset` : "Loading live prices…"}</Badge></div>
    <p className="mt-2 text-xs text-muted-foreground">Each bar is the index points a holding has added or removed since the last daily reset, using live prices. Weights drift from target (CC 50%, others 2%) as prices move and reset at 00:00 UTC.</p>
    <div className="mt-4 grid gap-2 sm:flex sm:items-center sm:justify-between">
      <div role="group" aria-label="Filter holdings" className="grid min-w-0 grid-cols-4 gap-1 rounded-lg border border-border bg-muted/30 p-1 sm:flex">{([["all", "All", all.length], ["gainers", "Gainers", all.filter((r) => r.pts > 0).length], ["losers", "Losers", all.filter((r) => r.pts < 0).length], ["top", "Top 10", null]] as const).map(([k, l, n]) => <button key={k} type="button" onClick={() => setView(k)} aria-pressed={view === k} className={`flex h-11 min-w-0 flex-col items-center justify-center rounded-md px-2 text-xs font-semibold transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 ${view === k ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><span className="truncate">{l}</span>{n != null && <span className={`text-[10px] tabular-nums ${view === k ? "opacity-80" : "opacity-60"}`}>{n}</span>}</button>)}</div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find token" className="h-11 text-sm sm:h-9 sm:w-40 sm:text-xs" aria-label="Find token" />
    </div>
    {all.length > 0 && rows.length === 0 && <p className="mt-6 text-center text-xs text-muted-foreground">No holdings match this filter.</p>}
    <div className="mt-3 w-full min-w-0" style={{ height: rows.length ? Math.max(160, rows.length * 22 + 30) : 0 }} role="img" aria-label="Live weighted contribution by holding">
      {rows.length > 0 && <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} layout="vertical" margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} strokeDasharray="3 3" />
        <XAxis type="number" tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => Number(v).toFixed(2)} />
        <YAxis type="category" dataKey="symbol" tick={axis} axisLine={false} tickLine={false} width={48} interval={0} />
        <ReferenceLine x={0} stroke="var(--muted-foreground)" />
        <Tooltip cursor={{ fill: "color-mix(in srgb, var(--primary) 8%, transparent)" }} {...chartTooltipProps} formatter={(_v, _n, item: any) => { const r = item.payload; return [`${f2(r.pts)} pts · ${f2(r.ret)}% · weight ${(r.weight * 100).toFixed(2)}% (target ${(r.target * 100).toFixed(0)}%)`, r.symbol]; }} />
        <Bar dataKey="pts" isAnimationActive={false}>{rows.map((r) => <Cell key={r.symbol} fill={r.pts >= 0 ? UP : DOWN} />)}</Bar>
      </BarChart></ResponsiveContainer>}
    </div>
    <div className="mt-4 hidden flex-wrap gap-2 sm:flex">{rows.map((r) => <Button asChild variant="outline" size="sm" key={r.symbol} className="h-7 px-2 text-xs tabular-nums"><Link to="/asset/$id" params={{ id: CANDIDATES.find((a) => a.symbol === r.symbol)?.id ?? r.symbol }}>{r.symbol} · {(r.weight * 100).toFixed(2)}%</Link></Button>)}</div>
  </div>;
}

/** Standalone weighted-contribution bars (used in the Constituents tab). */
export function CipContribution() {
  const live = useLiveCip(15_000);
  return <WeightedContribution live={live} />;
}
