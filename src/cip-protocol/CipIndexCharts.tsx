import { useEffect, useMemo, useState } from "react";
import { Activity, Download, GitCompareArrows, Scale } from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ChevronDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CIP } from "./cip";
import { CIP_CHART_ASSETS, CIP_OBSERVATION, exportCipObservation } from "./cipPresentation";

const axis = { fontSize: 10, fill: "var(--muted-foreground)" };
const tooltipStyle = { background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const ranges = ["7D", "30D", "90D", "All"];
export const chartAxis = axis;
export const chartTooltip = tooltipStyle;

export function downloadObservation() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(exportCipObservation(), null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "cip-inception-observation.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

type LiveCip = { generated: string; series: { d: string; v: number }[]; currentLevel: number; liveError: boolean; constituents: { symbol: string; name?: string; changeSinceInception: number | null; units?: number; price?: number | null; target?: number }[] };
function useLiveCip() {
  const [data, setData] = useState<LiveCip | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => { if (alive && j) setData(j); }).catch(() => {});
    load(); const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return data;
}

export function CipIndexCharts() {
  const [range, setRange] = useState("All");
  const [compare, setCompare] = useState(false);
  const [enabled, setEnabled] = useState<string[]>(["CC", "LINK", "CBTC"]);
  const live = useLiveCip();
  const assets = useMemo(() => (live?.constituents ?? []).filter((c) => (c.units ?? 0) > 0).map((c, i) => ({ symbol: c.symbol, name: c.name ?? c.symbol, color: i === 0 ? "var(--primary)" : `var(--cip-chart-${(i - 1) % 6 + 1})`, chg: c.changeSinceInception })), [live]);
  const [query, setQuery] = useState("");
  const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rows = useMemo(() => {
    const out: Record<string, number | string>[] = (live?.series ?? [{ d: CIP.inception, v: CIP.base }]).map((p) => ({ date: p.d, value: p.v, ...Object.fromEntries(assets.map((a) => [a.symbol, 100])) }));
    if (live && !live.liveError && Number.isFinite(live.currentLevel)) {
      const today = live.generated.slice(0, 10);
      const marks = Object.fromEntries(assets.map((a) => [a.symbol, Number.isFinite(a.chg as number) ? 100 + (a.chg as number) : null]));
      const point = { date: today, value: live.currentLevel, ...marks } as Record<string, number | string>;
      if (out.at(-1)?.["date"] === today) out[out.length - 1] = point; else out.push(point);
    }
    const days = range === "All" ? Infinity : parseInt(range, 10);
    const end = Date.parse(String(out.at(-1)?.["date"]));
    return out.filter((r) => Date.parse(String(r["date"])) >= end - days * 86400000);
  }, [live, range, assets]);
  const level = live?.currentLevel ?? CIP.base;
  const values = rows.map((r) => Number(r["value"]));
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
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-xs text-muted-foreground"><Activity className="h-4 w-4" /> CIP Index · since inception (19 Nov 2026, 10:34 UTC)</div><div className="mt-2 flex flex-wrap items-center gap-3"><span className="text-3xl font-bold tabular-nums sm:text-4xl">{fmt(level)}</span><Badge variant="outline">{live ? (live.liveError ? "Last stored level" : "Live intraday") : "Loading…"}</Badge>{live && <span className={`text-sm font-semibold tabular-nums ${ch >= 0 ? "text-primary" : "text-destructive"}`}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}% since inception</span>}</div><p className="mt-2 max-w-3xl text-xs text-muted-foreground">50% Canton Coin + 50% ecosystem · base 1,000 · daily reset at 00:00 UTC. Daily closes from stored observations; the last point is today's live mark{live ? ` (updated ${new Date(live.generated).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })})` : ""}.</p></div><Button size="icon" variant="outline" aria-label="Export Canton index observation" title="Export observation" onClick={downloadObservation}><Download className="h-4 w-4" /></Button></div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label className="flex shrink-0 items-center gap-2 text-xs"><GitCompareArrows className="hidden h-4 w-4 text-muted-foreground sm:block" /><Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare constituents" />Compare</label>
          {compare && <Popover><PopoverTrigger asChild><Button size="sm" variant="outline" className="min-w-0"><span className="truncate">{enabled.length ? `${enabled.length} of ${assets.length} constituents` : "Choose constituents"}</span><ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0" /></Button></PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-2">
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search constituents…" className="h-8 text-xs" />
              <div className="mt-2 flex justify-between px-1 text-[11px]"><button className="text-primary" onClick={() => setEnabled(assets.map((a) => a.symbol))}>Select all</button><button className="text-muted-foreground" onClick={() => setEnabled([])}>Clear</button></div>
              <div className="mt-1 max-h-64 overflow-y-auto">{assets.filter((a) => `${a.symbol} ${a.name}`.toLowerCase().includes(query.toLowerCase())).map((a) => <label key={a.symbol} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1.5 text-xs hover:bg-muted"><Checkbox checked={enabled.includes(a.symbol)} onCheckedChange={() => toggle(a.symbol)} /><span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: a.color }} /><span className="font-semibold">{a.symbol}</span><span className="min-w-0 flex-1 truncate text-muted-foreground">{a.name}</span>{Number.isFinite(a.chg as number) && <span className="tabular-nums" style={{ color: (a.chg as number) >= 0 ? "#22c55e" : "#ef4444" }}>{(a.chg as number) >= 0 ? "+" : ""}{(a.chg as number).toFixed(2)}%</span>}</label>)}</div>
            </PopoverContent></Popover>}
        </div>
        <div className="flex shrink-0 gap-0.5">{ranges.map((r) => <Button size="sm" className="h-7 px-2 text-xs" variant={range === r ? "secondary" : "ghost"} key={r} onClick={() => setRange(r)} aria-pressed={range === r}>{r}</Button>)}</div>
      </div>
      <div className="mt-5 h-[240px] min-w-0 w-full sm:h-[300px]" role="img" aria-label={`CIP index chart, currently ${fmt(level)}`}>
        <ResponsiveContainer width="100%" height="100%"><ComposedChart data={rows} margin={{ top: 10, right: 0, bottom: 4, left: -4 }}>
          <defs><linearGradient id="cip-index-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tick={axis} tickFormatter={dateLabel} axisLine={false} tickLine={false} />
          <YAxis yAxisId="index" domain={idxDomain} tick={axis} axisLine={false} tickLine={false} width={40} />
          {compare && <YAxis yAxisId="compare" orientation="right" domain={cmpDomain} tick={axis} axisLine={false} tickLine={false} width={36} />}
          <Tooltip cursor={{ fill: "color-mix(in srgb, var(--primary) 8%, transparent)", stroke: "var(--border)" }} contentStyle={tooltipStyle} labelFormatter={(v) => dateLabel(String(v))} formatter={(v: number) => Number(v).toFixed(2)} />
          <ReferenceLine yAxisId="index" y={1000} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
          <Area yAxisId="index" dataKey="value" name="CIP Index" stroke="var(--primary)" fill="url(#cip-index-fill)" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
          {compare && assets.filter((asset) => enabled.includes(asset.symbol)).map((asset) => <Line key={asset.symbol} yAxisId="compare" dataKey={asset.symbol} name={`${asset.symbol} · indexed to 100`} stroke={asset.color} strokeWidth={1.5} dot={{ r: 3 }} connectNulls isAnimationActive={false} />)}
        </ComposedChart></ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">{[["Index value", fmt(level)], ["Since previous close", prev ? `${level >= prev ? "+" : ""}${((level / prev - 1) * 100).toFixed(2)}%` : "Unavailable"], ["High · range", fmt(high)], ["Max drawdown", rows.length > 1 ? `${dd < -5e-5 ? (dd * 100).toFixed(2) : "0.00"}%` : "Insufficient history"]].map(([label, value]) => <div key={label}><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums">{value}</p></div>)}</div>
      <p className="mt-4 text-[11px] text-muted-foreground">Component lines are each coin's own price indexed to 100 at inception; they are not CIP basket performance. Refreshes every 30 seconds.</p>
    </div>
    <WeightedContribution live={live} />
  </div>;
}

const historyIds: Record<string, string> = { CC: "canton-network", CBTC: "bitsafe-bridged-wrapped-bitcoin-canton", LINK: "chainlink", ZRO: "layerzero", PYTH: "pyth-network", RED: "redstone-oracles", W: "wormhole", SOLV: "solv-protocol", FRAX: "frax-share", WCT: "connect-token-wct", GOATED: "goat-network" };
type History = { generated: string; prices: Record<string, [number, number][]> };

export function CipReferenceChart() {
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState(false);
  const [symbol, setSymbol] = useState("CC");
  const [range, setRange] = useState("All");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/canton/data/canton-index-history.json", { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("History unavailable");
      const value = await response.json();
      if (!value.prices || typeof value.generated !== "string") throw new Error("Invalid history");
      setHistory(value);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, []);
  const data = useMemo(() => {
    const key = historyIds[symbol]; const rows: [number, number][] = (key && history?.prices[key]) || [];
    const end = rows.at(-1)?.[0] ?? 0;
    const days = range === "All" ? Infinity : parseInt(range, 10);
    return rows.filter(([time, price]) => Number.isFinite(price) && price > 0 && time >= end - days * 86400000).map(([time, price]) => ({ time, price }));
  }, [history, symbol, range]);
  return <div className="rounded-lg border border-border bg-card p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-semibold">{CIP_CHART_ASSETS.find((asset) => asset.symbol === symbol)?.name} · USD price</h3><p className="mt-1 text-xs text-muted-foreground">Archived source prices · observed {history?.generated ?? CIP_OBSERVATION.date}</p></div><Select value={symbol} onValueChange={setSymbol}><SelectTrigger className="w-44" aria-label="Reference chart asset"><SelectValue /></SelectTrigger><SelectContent>{Object.keys(historyIds).map((asset) => <SelectItem value={asset} key={asset}>{asset}</SelectItem>)}</SelectContent></Select></div><div className="mt-4 flex gap-1">{ranges.map((r) => <Button key={r} size="sm" variant={range === r ? "secondary" : "ghost"} onClick={() => setRange(r)}>{r}</Button>)}</div>
    <div className="mt-4 h-[360px] min-w-0 w-full" role="img" aria-label={`${symbol} archived price chart`}>{error ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Archived prices unavailable.</p> : !history ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading archived prices…</p> : <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tick={axis} tickFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} minTickGap={45} axisLine={false} tickLine={false} /><YAxis tick={axis} domain={["auto", "auto"]} width={65} tickFormatter={(value) => `$${Number(value).toLocaleString("en-US", { maximumSignificantDigits: 3 })}`} axisLine={false} tickLine={false} /><Tooltip cursor={{ fill: "color-mix(in srgb, var(--primary) 8%, transparent)", stroke: "var(--border)" }} contentStyle={tooltipStyle} labelFormatter={(value) => new Date(Number(value)).toLocaleDateString("en-US", { timeZone: "UTC" })} /><Area dataKey="price" name={`${symbol} USD`} stroke="var(--primary)" fill="color-mix(in srgb, var(--primary) 12%, transparent)" strokeWidth={2} isAnimationActive={false} /></ComposedChart></ResponsiveContainer>}</div><p className="mt-3 text-[11px] text-muted-foreground">Constituent history includes dates before CIP inception; it is not a CIP index backtest. BARD and CRO histories are unavailable in the supplied snapshot.</p></div>;
}
const UP = "#22c55e", DOWN = "#ef4444";
/* Live weighted contribution: each holding's index points now, and points gained or lost since the last daily reset. */
function WeightedContribution({ live }: { live: LiveCip | null }) {
  const [view, setView] = useState<"all" | "gainers" | "losers" | "top">("all");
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
    <div className="flex items-center gap-2 text-xs text-muted-foreground"><Scale className="h-4 w-4" />CIP Index · weighted contribution (live)</div>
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
        <Tooltip cursor={{ fill: "color-mix(in srgb, var(--primary) 8%, transparent)" }} contentStyle={tooltipStyle} formatter={(_v, _n, item: any) => { const r = item.payload; return [`${f2(r.pts)} pts · ${f2(r.ret)}% · weight ${(r.weight * 100).toFixed(2)}% (target ${(r.target * 100).toFixed(0)}%)`, r.symbol]; }} />
        <Bar dataKey="pts" isAnimationActive={false}>{rows.map((r) => <Cell key={r.symbol} fill={r.pts >= 0 ? UP : DOWN} />)}</Bar>
      </BarChart></ResponsiveContainer>}
    </div>
    <div className="mt-4 hidden flex-wrap gap-2 sm:flex">{rows.map((r) => <Badge variant="outline" key={r.symbol} className="tabular-nums">{r.symbol} · {(r.weight * 100).toFixed(2)}%</Badge>)}</div>
  </div>;
}
