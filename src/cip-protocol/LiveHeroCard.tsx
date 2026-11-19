import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Maximize2 } from "lucide-react";
import IndexDashboard from "./IndexDashboard";
import type { LiveConstituent } from "./useLiveCip";
import { Button } from "@/components/ui/button";
import { CIP, CIP_NOTICE } from "./cip";
import { useSimulatedLevel } from "./useSimulatedLevel";
import { chartTooltipProps } from "./chartTheme";
import { last24Stats, spanLabel } from "./last24";
import { INTERVALS, bucketPoints, type IvKey } from "./hero-intervals";

const UP = "#22c55e", DOWN = "#ef4444";
type Idx = { generated: string; series: { d: string; v: number }[]; currentLevel: number; liveError: boolean; lastRebalance?: string; nextRebalance?: string; constituents?: { symbol: string; units?: number; price?: number | null }[] };
type Pt = { t: number; v: number };
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sign = (n: number) => (n >= 0 ? "+" : "−") + fmt(Math.abs(n));

/* First panel: index level is recomputed from live prices every 30s on the daily-rebalanced holdings. */
export default function LiveHeroCard() {
  const [idx, setIdx] = useState<Idx | null>(null);
  const [ticks, setTicks] = useState<Pt[]>([]);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const [iv, setIv] = useState<IvKey>("15s");
  const [open, setOpen] = useState(false);
  const last = useRef<number | null>(null);
  useEffect(() => {
    let alive = true;
    // Intraday seed: observed minute readings of the same 26-member basket (Extended Play).
    fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!alive || !j?.ticks) return;
      const start = Date.now() - 86400_000;
      setTicks((cur) => [...j.ticks.map((x: any) => ({ t: Date.parse(x.ts), v: Number(x.extended) })).filter((p: Pt) => p.t >= start && Number.isFinite(p.v)), ...cur].sort((a, b) => a.t - b.t));
    }).catch(() => {});
    const load = () => fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: Idx | null) => {
      if (!alive || !j || j.liveError || !Number.isFinite(j.currentLevel)) return;
      const prev = last.current;
      if (prev != null && j.currentLevel !== prev) { setFlash(j.currentLevel > prev ? "up" : "down"); setTimeout(() => alive && setFlash(null), 1200); }
      last.current = j.currentLevel;
      setIdx(j);
      setTicks((cur) => [...cur, { t: Math.max(Date.now(), (cur.at(-1)?.t ?? 0) + 1), v: j.currentLevel }].slice(-3000));
    }).catch(() => {});
    load(); const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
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

  return <div className="rounded-lg border border-border/60 bg-card p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-2xl font-bold tracking-tight text-foreground">CIP Index</span>
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Live Pricing</span>
      </div>
      <Button size="icon" variant="outline" className="h-11 w-11 shrink-0" aria-label="Expand index dashboard" title="Expand index dashboard" onClick={() => setOpen(true)}><Maximize2 className="h-5 w-5" /></Button>
    </div>
    <div className="mt-3 flex flex-wrap items-baseline gap-3">
      <span className="text-6xl font-bold tabular-nums transition-colors duration-500 sm:text-7xl" style={{ color: level != null ? color : undefined }}>{shown != null ? <Odometer value={fmt(target ?? shown)} /> : "—"}{flash && <span className="ml-1 text-3xl">{flash === "up" ? "▲" : "▼"}</span>}</span>
      <span className="text-base font-semibold tabular-nums" style={{ color: day24 ? (day24.change >= 0 ? UP : DOWN) : undefined }}>{day24 ? `${sign(day24.change)} (${sign(day24.changePct)}%)` : "—"}<span className="ml-1 text-xs font-medium text-muted-foreground">Last 24h</span></span>
    </div>
    {day24 && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border/60 bg-muted/20 px-4 py-2.5 text-xs tabular-nums">
      <span className="font-semibold uppercase tracking-wide text-muted-foreground">Last 24 data</span>
      <span>Open <b className="font-semibold text-foreground">{fmt(day24.open)}</b></span>
      <span>High <b className="font-semibold text-foreground">{fmt(day24.high)}</b></span>
      <span>Low <b className="font-semibold text-foreground">{fmt(day24.low)}</b></span>
      <span>Range <b className="font-semibold text-foreground">{fmt(day24.high - day24.low)}</b></span>
      <span className="text-muted-foreground">{day24.points} {day24.points === 1 ? "reading" : "readings"} · {spanLabel(day24.spanMs)} of history</span>
    </div>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-5 py-4">
      <div><p className="text-sm font-semibold text-muted-foreground">Since CIP inception</p><p className="mt-1 text-xs text-muted-foreground">19 November 2026, 10:34 UTC · base 1,000</p></div>
      <span className="text-base font-semibold tabular-nums transition-colors duration-500" style={{ color: incShown == null ? undefined : incShown >= 0 ? UP : DOWN }}>{incShown != null ? `${sign(incShown)} (${sign(incShown / 10)}%)` : "—"}</span>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">{idx ? <>Updated {time(Date.parse(idx.generated))} UTC · basket last rebalanced <span className="whitespace-nowrap">{idx.lastRebalance ?? "—"}</span> · next 00:00 UTC</> : "Daily-rebalanced basket, priced live."}</p>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Chart interval</span>
      <div role="group" aria-label="Chart interval" className="flex shrink-0 gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5">
        {INTERVALS.map((i) => <Button size="sm" key={i.key} variant={iv === i.key ? "secondary" : "ghost"} aria-pressed={iv === i.key} className="h-7 px-2 text-xs" onClick={() => setIv(i.key)}>{i.label}</Button>)}
      </div>
    </div>
    <div className="mt-2 h-40">
      {data.length > 1 ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <defs><linearGradient id="cipHeroFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={up ? UP : DOWN} stopOpacity={0.35} /><stop offset="100%" stopColor={up ? UP : DOWN} stopOpacity={0} /></linearGradient></defs>
        <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tickFormatter={stamp} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} minTickGap={40} axisLine={false} tickLine={false} />
        <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} width={44} axisLine={false} tickLine={false} tickFormatter={(v) => Number(v).toFixed(1)} />
        {priorClose && <ReferenceLine y={priorClose} stroke="var(--muted-foreground)" strokeDasharray="3 3" />}
        <Tooltip {...chartTooltipProps} labelFormatter={(t) => `${stamp(Number(t))} UTC`} formatter={(v) => [fmt(Number(v)), "CIP"]} />
        <Area type="monotone" dataKey="v" stroke={up ? UP : DOWN} strokeWidth={2} fill="url(#cipHeroFill)" isAnimationActive animationDuration={600} dot={false} activeDot={{ r: 4 }} />
      </AreaChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center rounded-md border border-dashed border-border p-3 text-center text-xs text-muted-foreground">{bucket.key === "1d" ? "A daily point needs another day of readings — only one so far." : "This chart fills in as live readings arrive…"}</div>}
    </div>
    <p className="mt-1 text-[10px] text-muted-foreground">{bucket.caption} · last 24 hours · {data.length} {data.length === 1 ? "point" : "points"} · observed readings only · dashed line = previous daily close</p>
    <p className="mt-4 text-[11px] text-muted-foreground">{CIP_NOTICE}</p>
    <IndexDashboard open={open} onOpenChange={setOpen} ticks={ticks} level={level} constituents={(idx?.constituents ?? []) as LiveConstituent[]} generated={idx?.generated} lastRebalance={idx?.lastRebalance} />
  </div>;
}

/* Rolling digits: each digit slides to its new value whenever the live level changes. */
function Odometer({ value }: { value: string }) {
  return <span className="inline-flex overflow-hidden" aria-label={value}>{value.split("").map((ch, i) => /\d/.test(ch)
    ? <span key={i} className="relative inline-block h-[1em] overflow-hidden leading-none" aria-hidden><span className="flex flex-col transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateY(-${Number(ch) * 10}%)` }}>{"0123456789".split("").map((d) => <span key={d} className="h-[1em] leading-none">{d}</span>)}</span></span>
    : <span key={i} className="leading-none" aria-hidden>{ch}</span>)}</span>;
}
