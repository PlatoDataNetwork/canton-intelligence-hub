import { startedOnLong } from "./start-date";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartArea, ChartLine, RefreshCw } from "lucide-react";
import "./index-chart.css";
import { Button } from "@/components/ui/button";
import { CIP, CIP_NOTICE } from "./cip";
import { useSimulatedLevel } from "./useSimulatedLevel";
import { chartTooltipProps } from "./chartTheme";
import { last24Stats, spanLabel } from "./last24";
import { INTERVALS, bucketPoints, type IvKey } from "./hero-intervals";
import type { CipIdx, Pt } from "./useCipIndexFeed";

const UP = "var(--cip-up)", DOWN = "var(--cip-down)";
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sign = (n: number) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));

/* First panel: index level is recomputed from live prices every 15s on the daily-rebalanced holdings. */
export default function LiveHeroCard({ idx, ticks, onRefresh, refreshing = false }: { idx: CipIdx | null; ticks: Pt[]; onRefresh?: () => void; refreshing?: boolean }) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const [iv, setIv] = useState<IvKey>("15s");
  const [chartStyle, setChartStyle] = useState<"area" | "line">("area");
  const [reduceMotion, setReduceMotion] = useState(true);
  const fillId = `cipHeroFill-${useId().replace(/:/g, "")}`;
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const streamed = useSimulatedLevel(idx?.currentLevel ?? null);
  const target = streamed ?? idx?.currentLevel ?? null;
  const prevT = useRef<number | null>(null);
  useEffect(() => {
    if (target == null) return;
    const p = prevT.current; prevT.current = target;
    if (p == null || Math.abs(target - p) < 0.005) return;
    setFlash(target > p ? "up" : "down"); const h = setTimeout(() => setFlash(null), 700);
    return () => clearTimeout(h);
  }, [target]);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (target == null) return;
    let raf = 0; const from = shown ?? target, t0 = performance.now();
    const step = (t: number) => { const k = Math.min(1, (t - t0) / 900); setShown(from + (target - from) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  const level = target;
  const closes = idx?.series ?? [];
  const today = idx?.generated.slice(0, 10);
  const priorClose = [...closes].reverse().find((p) => p.d < (today ?? ""))?.v ?? null;
  const chInc = level != null ? level - CIP.base : null;
  const day24 = useMemo(() => last24Stats(ticks, level, Date.now()), [ticks, level]);
  const incShown = shown != null ? shown - CIP.base : chInc;
  const up = (day24?.change ?? chInc ?? 0) >= 0;
  const color = flash ? (flash === "up" ? UP : DOWN) : up ? UP : DOWN;
  const bucket = INTERVALS.find((i) => i.key === iv) ?? INTERVALS[0];
  const data = useMemo(() => bucketPoints(ticks, bucket.ms), [ticks, bucket]);
  const time = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
  const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const stamp = (t: number) => (bucket.key === "1d" ? day(t) : time(t));

  return <div className="cip-hero-chart @container rounded-lg border border-border/60 bg-card p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-bold tracking-tight text-foreground">CIPX Index</span>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{idx?.liveError ? 'Last Stored Pricing' : 'Live Pricing'}</span>
      </div>
      {onRefresh && <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={onRefresh} disabled={refreshing} aria-label="Refresh price" title="Refresh price"><RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /></Button>}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-base font-semibold tabular-nums" style={{ color: day24 ? (day24.change >= 0 ? UP : DOWN) : undefined }}>{day24 ? `${sign(day24.change)} (${sign(day24.changePct)}%)` : "—"}<span className="ml-1 text-xs font-medium text-muted-foreground">Last 24h</span></span>
    </div>
    <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <span className="flex h-[1.15em] items-center overflow-hidden text-[clamp(40px,13cqw,72px)] font-bold leading-none tabular-nums transition-colors duration-500" style={{ color: level != null ? color : undefined }}>{shown != null ? <Odometer value={fmt(target ?? shown)} /> : "—"}<span className={`ml-2 shrink-0 self-center text-[0.45em] transition-opacity duration-300 ${flash ? "opacity-100" : "opacity-0"}`} aria-hidden>{flash === "down" ? "▼" : "▲"}</span></span>
    </div>
    {day24 && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/60 py-3 text-xs tabular-nums">
      <span className="font-semibold uppercase tracking-wide text-muted-foreground">Last 24 data</span>
      <span>Open <b className="font-semibold text-foreground">{fmt(day24.open)}</b></span>
      <span>High <b className="font-semibold text-foreground">{fmt(day24.high)}</b></span>
      <span>Low <b className="font-semibold text-foreground">{fmt(day24.low)}</b></span>
      <span>Range <b className="font-semibold text-foreground">{fmt(day24.high - day24.low)}</b></span>
      <span className="text-muted-foreground">{day24.points} {day24.points === 1 ? "reading" : "readings"} · {spanLabel(day24.spanMs)} of history</span>
    </div>}
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border py-3">
      <div><p className="text-sm font-semibold text-muted-foreground">Since CIPX inception</p><p className="mt-1 text-xs text-muted-foreground">{startedOnLong()} · base 1,000</p></div>
      <span className="text-base font-semibold tabular-nums transition-colors duration-500" style={{ color: incShown == null ? undefined : incShown >= 0 ? UP : DOWN }}>{incShown != null ? `${sign(incShown)} (${sign(incShown / 10)}%)` : "—"}</span>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">{idx ? <>Updated {time(Date.parse(idx.generated))} UTC · basket last rebalanced <span className="whitespace-nowrap">{idx.lastRebalance ?? "—"}</span> · next 00:00 UTC</> : "Daily-rebalanced basket, priced live."}</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label="Chart style" className="flex gap-1">
        <Button size="icon" variant={chartStyle === "area" ? "secondary" : "ghost"} className="h-8 w-8" aria-label="Area chart" title="Area chart" aria-pressed={chartStyle === "area"} onClick={() => setChartStyle("area")}><ChartArea className="h-4 w-4" /></Button>
        <Button size="icon" variant={chartStyle === "line" ? "secondary" : "ghost"} className="h-8 w-8" aria-label="Line chart" title="Line chart" aria-pressed={chartStyle === "line"} onClick={() => setChartStyle("line")}><ChartLine className="h-4 w-4" /></Button>
      </div>
      <div role="group" aria-label="Chart interval" className="flex shrink-0 gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5">
        {INTERVALS.map((i) => <Button size="sm" key={i.key} variant={iv === i.key ? "secondary" : "ghost"} aria-pressed={iv === i.key} className="h-7 px-2 text-xs" onClick={() => setIv(i.key)}>{i.label}</Button>)}
      </div>
    </div>
    <div className="cip-chart-surface mt-3" aria-label="CIPX observed readings chart">
      {data.length > 1 ? <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
        <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0.01} /></linearGradient></defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="2 6" vertical={false} />
        <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={stamp} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} minTickGap={40} axisLine={false} tickLine={false} />
        <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} width={44} axisLine={false} tickLine={false} tickFormatter={(v) => Number(v).toFixed(1)} />
        {priorClose && <ReferenceLine y={priorClose} stroke="var(--muted-foreground)" strokeDasharray="3 3" />}
        <Tooltip {...chartTooltipProps} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 4" }} labelFormatter={(t) => `${stamp(Number(t))} UTC`} formatter={(v) => [fmt(Number(v)), "CIPX"]} />
        {chartStyle === "area" && <Area type="linear" dataKey="v" stroke="none" fill={`url(#${fillId})`} isAnimationActive={!reduceMotion} animationDuration={750} tooltipType="none" />}
        <Line type="linear" dataKey="v" name="CIPX" stroke="var(--primary)" strokeWidth={2.5} isAnimationActive={!reduceMotion} animationDuration={750} animationEasing="ease-out" activeDot={{ r: 5, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }} dot={(props: { cx?: number; cy?: number; index?: number }) => {
          if (props.cx == null || props.cy == null || props.index !== data.length - 1) return <g />;
          return <g><circle className="cip-chart-pulse" cx={props.cx} cy={props.cy} r={4} /><circle className="cip-chart-endpoint" cx={props.cx} cy={props.cy} r={4} /></g>;
        }} />
      </ComposedChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground">{bucket.key === "1d" ? "A daily point needs another day of readings — only one so far." : "This chart fills in as live readings arrive…"}</div>}
    </div>
    <p className="mt-1 text-[10px] text-muted-foreground">{bucket.caption} · last 24 hours · {data.length} {data.length === 1 ? "point" : "points"} · observed readings only · dashed line = previous daily close</p>
    <p className="mt-4 text-[11px] text-muted-foreground">{CIP_NOTICE}</p>
  </div>;
}

/* Rolling digits: each digit slides to its new value whenever the live level changes.
   Fixed 1em columns with centered glyphs, so the row height never moves and digits never clip. */
function Odometer({ value }: { value: string }) {
  return <span className="inline-flex h-[1em] items-center overflow-hidden" aria-label={value}>{value.split("").map((ch, i) => /\d/.test(ch)
    ? <span key={i} className="relative inline-block h-[1em] overflow-hidden" aria-hidden><span className="flex flex-col transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateY(-${Number(ch) * 10}%)` }}>{"0123456789".split("").map((d) => <span key={d} className="flex h-[1em] items-center justify-center leading-none">{d}</span>)}</span></span>
    : <span key={i} className="flex h-[1em] items-center leading-none" aria-hidden>{ch}</span>)}</span>;
}
