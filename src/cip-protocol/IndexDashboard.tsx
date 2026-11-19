import { useMemo, useState } from "react";
import { Area, Bar, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { bollinger, ema, macd, rsi, sma } from "@/cip-compare/ta";
import { chartTooltipProps } from "./chartTheme";
import { CIP, CIP_NOTICE } from "./cip";
import { INTERVALS, bucketPoints, type IvKey } from "./hero-intervals";
import type { LiveConstituent } from "./useLiveCip";

const UP = "#22c55e", DOWN = "#ef4444";
type Pt = { t: number; v: number };
const f2 = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "—" : `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`);
const tone = (n: number | null | undefined) => (n == null ? undefined : n >= 0 ? UP : DOWN);
const price = (p?: number | null) => (p == null ? "—" : p >= 1 ? `$${f2(p)}` : `$${p.toPrecision(3)}`);

type Props = { open: boolean; onOpenChange: (o: boolean) => void; ticks: Pt[]; level: number | null; constituents: LiveConstituent[]; generated?: string | undefined; lastRebalance?: string | undefined };

export default function IndexDashboard({ open, onOpenChange, ticks, level, constituents, generated, lastRebalance }: Props) {
  const [iv, setIv] = useState<IvKey>("1m");
  const [ind, setInd] = useState({ sma: true, ema: false, bb: true });
  const bucket = INTERVALS.find((i) => i.key === iv) ?? INTERVALS[0];
  const pts = useMemo(() => bucketPoints(ticks, bucket.ms), [ticks, bucket]);

  const tech = useMemo(() => {
    const v = pts.map((p) => p.v);
    const s = sma(v, 20), e = ema(v, 50), b = bollinger(v, 20), r = rsi(v, 14), m = macd(v);
    return pts.map((p, i) => ({ t: p.t, v: p.v, sma: s[i], ema: i >= 10 ? e[i] : null, bbU: b[i]?.up ?? null, bbL: b[i]?.lo ?? null, rsi: r[i], macd: v.length > 26 ? m[i]?.macd : null, sig: v.length > 26 ? m[i]?.signal : null, hist: v.length > 26 ? m[i]?.hist : null }));
  }, [pts]);

  const stats = useMemo(() => {
    const v = ticks.map((p) => p.v);
    if (!v.length) return null;
    const hi = Math.max(...v), lo = Math.min(...v);
    const rets = v.slice(1).map((x, i) => Math.log(x / v[i]!));
    const mu = rets.reduce((s, x) => s + x, 0) / (rets.length || 1);
    const sd = Math.sqrt(rets.reduce((s, x) => s + (x - mu) ** 2, 0) / (rets.length || 1));
    let peak = v[0]!, dd = 0; for (const x of v) { peak = Math.max(peak, x); dd = Math.min(dd, x / peak - 1); }
    const lastRsi = [...tech].reverse().find((x) => x.rsi != null)?.rsi ?? null;
    const lastSma = [...tech].reverse().find((x) => x.sma != null)?.sma ?? null;
    return { hi, lo, sd: sd * 100, dd: dd * 100, n: v.length, rsi: lastRsi, sma: lastSma };
  }, [ticks, tech]);

  const held = constituents.filter((c) => (c.target ?? 0) > 0 || (c.units ?? 0) > 0);
  const contrib = held.map((c) => ({ sym: c.symbol, name: c.name ?? c.symbol, w: (c.weight ?? c.target ?? 0) * (c.weight != null && c.weight > 1 ? 1 : 100), ch: c.change24h ?? null, inc: c.changeSinceInception ?? null, price: c.price, native: c.native }))
    .map((c) => ({ ...c, pts: c.inc != null ? (c.w / 100) * c.inc * (CIP.base / 100) : 0 }))
    .sort((a, b) => b.w - a.w);
  const adv = contrib.filter((c) => (c.ch ?? 0) > 0).length, dec = contrib.filter((c) => (c.ch ?? 0) < 0).length;
  const ccW = contrib.find((c) => c.sym === "CC")?.w ?? 0;
  const top5 = contrib.slice(0, 5).reduce((s, c) => s + c.w, 0);
  const hhi = contrib.reduce((s, c) => s + (c.w / 100) ** 2, 0);
  const inc = level != null ? (level / CIP.base - 1) * 100 : null;
  const sig = stats?.rsi == null ? "Neutral" : stats.rsi > 70 ? "Overbought" : stats.rsi < 30 ? "Oversold" : "Neutral";
  const trend = level != null && stats?.sma != null ? (level >= stats.sma ? "Above 20-period average" : "Below 20-period average") : "Building history";
  const time = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });


  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="sip-root max-h-[95vh] w-[96vw] max-w-[1400px] overflow-y-auto p-4 sm:p-6">
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-baseline gap-3"><span>CIPX Index · fundamentals & technicals</span><span className="text-3xl font-bold tabular-nums" style={{ color: tone(inc) }}>{level != null ? f2(level) : "—"}</span><span className="text-sm font-semibold" style={{ color: tone(inc) }}>{pct(inc)} since inception</span></DialogTitle>
        <DialogDescription>{generated ? `Updated ${time(Date.parse(generated))} UTC` : "Live"} · base 1,000 at 19 Nov 2026 10:34 UTC · rebalanced daily{lastRebalance ? ` (last ${lastRebalance})` : ""}</DialogDescription>
      </DialogHeader>

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        <Kpi k="Session high" v={stats ? f2(stats.hi) : "—"} />
        <Kpi k="Session low" v={stats ? f2(stats.lo) : "—"} />
        <Kpi k="Max drawdown" v={stats ? pct(stats.dd) : "—"} c={DOWN} />
        <Kpi k="Tick volatility" v={stats ? `${stats.sd.toFixed(3)}%` : "—"} s="std. dev. per reading" />
        <Kpi k="RSI (14)" v={stats?.rsi != null ? stats.rsi.toFixed(1) : "—"} s={sig} />
        <Kpi
          k="Breadth 24H"
          v={<span className="inline-flex items-baseline gap-1.5"><span style={{ color: UP }}>{adv} ▲</span><span className="text-muted-foreground">/</span><span style={{ color: DOWN }}>{dec} ▼</span></span>}
          s={<span style={{ color: tone(adv - dec) }}>{adv === dec ? "no net move" : `${adv > dec ? "+" : "−"}${Math.abs(adv - dec)} net`}</span>}
        />
        <Kpi k="Constituents" v={String(contrib.length)} s={`CC ${ccW.toFixed(1)}%`} />
        <Kpi k="Concentration" v={`${(1 / (hhi || 1)).toFixed(1)}`} s={`effective holdings · top 5 = ${top5.toFixed(0)}%`} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Panel title="Price & overlays" className="lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">{([["sma", "SMA 20"], ["ema", "EMA 50"], ["bb", "Bollinger"]] as const).map(([k, l]) => <Button key={k} size="sm" variant={ind[k] ? "secondary" : "ghost"} aria-pressed={ind[k]} className="h-7 px-2 text-xs" onClick={() => setInd((s) => ({ ...s, [k]: !s[k] }))}>{l}</Button>)}</div>
            <div role="group" aria-label="Interval" className="flex gap-0.5 rounded-lg border border-border bg-muted/30 p-0.5">{INTERVALS.map((i) => <Button key={i.key} size="sm" variant={iv === i.key ? "secondary" : "ghost"} aria-pressed={iv === i.key} className="h-7 px-2 text-xs" onClick={() => setIv(i.key)}>{i.label}</Button>)}</div>
          </div>
          <div className="h-72">{tech.length > 1 ? <ResponsiveContainer width="100%" height="100%"><ComposedChart data={tech} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <defs><linearGradient id="idxd" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs>
            <XAxis dataKey="t" tickFormatter={time} tick={{ fontSize: 10 }} minTickGap={40} />
            <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10 }} width={52} tickFormatter={(x) => f2(x)} />
            <Tooltip {...chartTooltipProps} labelFormatter={(t) => `${time(Number(t))} UTC`} formatter={(v: number, n: string) => [v == null ? "—" : f2(v), n]} />
            <ReferenceLine y={CIP.base} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
            {ind.bb && <Line dataKey="bbU" name="BB upper" stroke="#a78bfa" dot={false} strokeWidth={1} strokeDasharray="3 3" isAnimationActive={false} />}
            {ind.bb && <Line dataKey="bbL" name="BB lower" stroke="#a78bfa" dot={false} strokeWidth={1} strokeDasharray="3 3" isAnimationActive={false} />}
            <Area dataKey="v" name="CIPX" stroke="var(--primary)" fill="url(#idxd)" strokeWidth={2} isAnimationActive={false} />
            {ind.sma && <Line dataKey="sma" name="SMA 20" stroke="#38bdf8" dot={false} strokeWidth={1.5} isAnimationActive={false} />}
            {ind.ema && <Line dataKey="ema" name="EMA 50" stroke="#f59e0b" dot={false} strokeWidth={1.5} isAnimationActive={false} />}
          </ComposedChart></ResponsiveContainer> : <Empty />}</div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><p className="text-[10px] font-semibold uppercase text-muted-foreground">RSI 14</p><div className="h-24"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={tech}><XAxis dataKey="t" hide /><YAxis domain={[0, 100]} ticks={[30, 70]} tick={{ fontSize: 9 }} width={24} /><ReferenceLine y={70} stroke={DOWN} strokeDasharray="3 3" /><ReferenceLine y={30} stroke={UP} strokeDasharray="3 3" /><Tooltip {...chartTooltipProps} labelFormatter={(t) => time(Number(t))} formatter={(v: number) => [v?.toFixed(1), "RSI"]} /><Line dataKey="rsi" stroke="#38bdf8" dot={false} isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div></div>
            <div><p className="text-[10px] font-semibold uppercase text-muted-foreground">MACD (12, 26, 9)</p><div className="h-24"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={tech}><XAxis dataKey="t" hide /><YAxis tick={{ fontSize: 9 }} width={36} tickFormatter={(x) => x.toFixed(1)} /><Tooltip {...chartTooltipProps} labelFormatter={(t) => time(Number(t))} formatter={(v: number, n: string) => [v?.toFixed(3), n]} /><Bar dataKey="hist" name="Histogram" isAnimationActive={false}>{tech.map((d, i) => <Cell key={i} fill={(d.hist ?? 0) >= 0 ? UP : DOWN} />)}</Bar><Line dataKey="macd" name="MACD" stroke="#38bdf8" dot={false} isAnimationActive={false} /><Line dataKey="sig" name="Signal" stroke="#f59e0b" dot={false} isAnimationActive={false} /></ComposedChart></ResponsiveContainer></div></div>
          </div>
        </Panel>

        <Panel title="Technical summary">
          <ul className="space-y-2 text-sm">
            {[["Trend", trend], ["Momentum (RSI)", stats?.rsi != null ? `${stats.rsi.toFixed(1)} · ${sig}` : "Building history"], ["Range position", stats && level != null && stats.hi > stats.lo ? `${(((level - stats.lo) / (stats.hi - stats.lo)) * 100).toFixed(0)}% of session range` : "—"], ["Readings", stats ? `${stats.n} observed prices` : "—"], ["Rebalance", "Daily at 00:00 UTC"], ["Weighting", "Canton Coin 50% · rest equal"]].map(([k, v]) => <li key={k} className="flex justify-between gap-3 border-b border-border/50 pb-2"><span className="text-muted-foreground">{k}</span><span className="text-right font-semibold">{v}</span></li>)}
          </ul>
          <h3 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Weight allocation</h3>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">{contrib.map((c, i) => <div key={c.sym} title={`${c.sym} ${c.w.toFixed(2)}%`} style={{ width: `${c.w}%`, background: c.sym === "CC" ? "var(--primary)" : `hsl(${(i * 37) % 360} 55% 55%)` }} />)}</div>
          <p className="mt-1 text-[10px] text-muted-foreground">Canton Coin {ccW.toFixed(1)}% · {contrib.length - 1} others share the rest</p>
        </Panel>
      </div>

      <section className="mt-3">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Constituents · fundamentals & performance</h3><span className="text-[10px] text-muted-foreground">{contrib.length} holdings · sorted by weight</span></div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{contrib.map((c, i) => {
          const tgt = held.find((h) => h.symbol === c.sym)?.target, units = held.find((h) => h.symbol === c.sym)?.units;
          const tW = tgt != null ? tgt * (tgt > 1 ? 1 : 100) : null, drift = tW != null ? c.w - tW : null;
          const share = inc ? (c.pts / ((level ?? CIP.base) - CIP.base)) * 100 : null;
          return <article key={c.sym} className="rounded-lg border border-border bg-card p-3" style={{ borderLeft: `3px solid ${tone(c.inc) ?? "var(--border)"}` }}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-bold">{c.name}</p><p className="text-[11px] text-muted-foreground">#{i + 1} · {c.sym}{c.native && <span className="ml-1 rounded bg-primary/15 px-1 text-[9px] text-primary">native</span>}</p></div><div className="text-right"><p className="text-sm font-bold tabular-nums">{price(c.price)}</p><p className="text-[11px] font-semibold tabular-nums" style={{ color: tone(c.ch) }}>{pct(c.ch)} 24h</p></div></div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full" style={{ width: `${Math.min(100, c.w * (c.sym === "CC" ? 1 : 4))}%`, background: c.sym === "CC" ? "var(--primary)" : "var(--muted-foreground)" }} /></div>
            <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1.5 text-[11px]">
              <Stat k="Weight" v={`${c.w.toFixed(2)}%`} />
              <Stat k="Target" v={tW != null ? `${tW.toFixed(2)}%` : "—"} />
              <Stat k="Drift" v={drift != null ? `${drift >= 0 ? "+" : "−"}${Math.abs(drift).toFixed(2)}` : "—"} c={tone(drift)} />
              <Stat k="Since inc." v={pct(c.inc)} c={tone(c.inc)} />
              <Stat k="Index pts" v={`${c.pts >= 0 ? "+" : "−"}${Math.abs(c.pts).toFixed(2)}`} c={tone(c.pts)} />
              <Stat k="Share of move" v={share != null && Number.isFinite(share) ? `${share.toFixed(0)}%` : "—"} />
              <Stat k="Units" v={units != null ? units.toLocaleString("en-US", { maximumFractionDigits: units < 10 ? 4 : 0 }) : "—"} />
              <Stat k="Weighted 24h" v={c.ch != null ? `${((c.w / 100) * c.ch).toFixed(3)}%` : "—"} c={tone(c.ch)} />
              <Stat k="Type" v={c.native ? "Pure play" : "Listed"} />
            </dl>
          </article>;
        })}</div>
      </section>
      <p className="mt-3 text-[11px] text-muted-foreground">Observed readings only; technical indicators fill in as history builds. {CIP_NOTICE}</p>
    </DialogContent>
  </Dialog>;
}
const Kpi = ({ k, v, c, s }: { k: string; v: React.ReactNode; c?: string | undefined; s?: React.ReactNode }) => <div className="rounded-lg border border-border bg-muted/20 p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</p><p className="mt-1 text-lg font-bold tabular-nums" style={{ color: c }}>{v}</p>{s && <p className="text-[10px] text-muted-foreground">{s}</p>}</div>;
const Panel = ({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) => <section className={`rounded-lg border border-border bg-card p-4 ${className}`}><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>{children}</section>;
const Stat = ({ k, v, c }: { k: string; v: string; c?: string | undefined }) => <div><dt className="text-[9px] uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="font-semibold tabular-nums" style={{ color: c }}>{v}</dd></div>;
const Empty = () => <div className="flex h-full items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">Chart fills in as live readings arrive…</div>;
