import { useEffect, useMemo, useState } from "react";
import { Activity, Download, GitCompareArrows, Scale } from "lucide-react";
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CIP } from "./cip";
import { CIP_CHART_ASSETS, CIP_OBSERVATION, exportCipObservation } from "./cipPresentation";

const axis = { fontSize: 10, fill: "hsl(var(--muted-foreground))" };
const tooltipStyle = { background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 };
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

export function CipIndexCharts() {
  const [range, setRange] = useState("All");
  const [compare, setCompare] = useState(false);
  const [enabled, setEnabled] = useState<string[]>(["CC", "LINK", "CBTC"]);
  const point = { date: CIP.inception, value: CIP.base, ...Object.fromEntries(CIP_CHART_ASSETS.map((asset) => [asset.symbol, 100])) };
  const toggle = (symbol: string) => setEnabled((current) => current.includes(symbol) ? current.filter((s) => s !== symbol) : [...current, symbol]);
  return <div className="space-y-6">
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-xs text-muted-foreground"><Activity className="h-4 w-4" /> CIP Index · since inception (13 Nov 2026)</div><div className="mt-2 flex flex-wrap items-center gap-3"><span className="text-4xl font-bold tabular-nums">1,000.00</span><Badge variant="outline">Inception observation</Badge></div><p className="mt-2 max-w-3xl text-xs text-muted-foreground">50% Canton Coin + 50% ecosystem · base 1,000 · daily reset at 00:00 UTC. One verified observation; subsequent index prints are unavailable.</p></div><Button size="icon" variant="outline" aria-label="Export Canton index observation" title="Export observation" onClick={downloadObservation}><Download className="h-4 w-4" /></Button></div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-xs"><GitCompareArrows className="h-4 w-4 text-muted-foreground" /><Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare Canton components" />Compare components</label><div className="flex gap-1">{ranges.map((r) => <Button size="sm" variant={range === r ? "secondary" : "ghost"} key={r} onClick={() => setRange(r)} aria-pressed={range === r}>{r}</Button>)}</div></div>
      {compare && <div className="mt-3 flex flex-wrap gap-1.5">{CIP_CHART_ASSETS.map((asset) => <Button key={asset.symbol} size="sm" variant={enabled.includes(asset.symbol) ? "secondary" : "outline"} onClick={() => toggle(asset.symbol)} aria-pressed={enabled.includes(asset.symbol)}>{asset.symbol}</Button>)}</div>}
      <div className="mt-5 h-[300px] min-w-0 w-full" role="img" aria-label="CIP index inception chart: one verified point at 1000 on November 13 2026">
        <ResponsiveContainer width="100%" height="100%"><ComposedChart data={[point]} margin={{ top: 15, right: 5, bottom: 12, left: 0 }}>
          <defs><linearGradient id="cip-index-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.35} /><stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tick={axis} tickFormatter={() => "Nov 13, 2026"} axisLine={false} tickLine={false} />
          <YAxis yAxisId="index" domain={[950, 1050]} tick={axis} axisLine={false} tickLine={false} width={48} />
          {compare && <YAxis yAxisId="compare" orientation="right" domain={[95, 105]} tick={axis} axisLine={false} tickLine={false} width={36} />}
          <Tooltip contentStyle={tooltipStyle} />
          <ReferenceLine yAxisId="index" y={1000} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" />
          <Area yAxisId="index" dataKey="value" name="CIP Index" stroke="hsl(var(--primary))" fill="url(#cip-index-fill)" strokeWidth={2} dot={{ r: 5 }} isAnimationActive={false} />
          {compare && CIP_CHART_ASSETS.filter((asset) => enabled.includes(asset.symbol)).map((asset) => <Line key={asset.symbol} yAxisId="compare" dataKey={asset.symbol} name={`${asset.symbol} · indexed to 100`} stroke={asset.color} dot={{ r: 3 }} isAnimationActive={false} />)}
        </ComposedChart></ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">{[["Index value", "1,000.00"], ["24H change", "Unavailable"], ["High · inception", "1,000.00"], ["Max drawdown", "Insufficient history"]].map(([label, value]) => <div key={label}><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums">{value}</p></div>)}</div>
      <p className="mt-4 text-[11px] text-muted-foreground">All ranges contain the same single observation. No backfilled performance, modeled alpha or invented market sentiment.</p>
    </div>
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Scale className="h-4 w-4" />CIP Index · weighted contribution</div><div className="mt-2 flex flex-wrap items-baseline gap-3"><span className="text-3xl font-bold">0.00 points</span><Badge variant="outline">Inception baseline</Badge></div><p className="mt-2 text-xs text-muted-foreground">Return contributions start at zero. Bars below show target allocations in the 1,000-point inception basket, not performance gains.</p>
      <div className="mt-5 flex flex-wrap gap-2">{CIP_CHART_ASSETS.map((asset) => <Badge variant="outline" key={asset.symbol}>{asset.symbol} · {(asset.weight * 100).toFixed(4)}%</Badge>)}</div>
      <div className="mt-4 h-[260px] w-full min-w-0" role="img" aria-label="Canton basket target allocation: CC 500 points, each ecosystem asset 41.6667 points"><ResponsiveContainer width="100%" height="100%"><BarChart data={[Object.fromEntries(CIP_CHART_ASSETS.map((asset) => [asset.symbol, CIP.base * asset.weight]))]} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}><CartesianGrid stroke="hsl(var(--border))" vertical={false} strokeDasharray="3 3" /><YAxis domain={[0, 1000]} tick={axis} axisLine={false} tickLine={false} width={48} /><XAxis tick={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} />{CIP_CHART_ASSETS.map((asset) => <Bar key={asset.symbol} dataKey={asset.symbol} name={asset.symbol} stackId="allocation" fill={asset.color} maxBarSize={150} isAnimationActive={false} />)}</BarChart></ResponsiveContainer></div>
    </div>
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
    <div className="mt-4 h-[360px] min-w-0 w-full" role="img" aria-label={`${symbol} archived price chart`}>{error ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Archived prices unavailable.</p> : !history ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading archived prices…</p> : <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data}><CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tick={axis} tickFormatter={(value) => new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })} minTickGap={45} axisLine={false} tickLine={false} /><YAxis tick={axis} domain={["auto", "auto"]} width={65} tickFormatter={(value) => `$${Number(value).toLocaleString("en-US", { maximumSignificantDigits: 3 })}`} axisLine={false} tickLine={false} /><Tooltip contentStyle={tooltipStyle} labelFormatter={(value) => new Date(Number(value)).toLocaleDateString("en-US", { timeZone: "UTC" })} /><Area dataKey="price" name={`${symbol} USD`} stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.12)" strokeWidth={2} isAnimationActive={false} /></ComposedChart></ResponsiveContainer>}</div><p className="mt-3 text-[11px] text-muted-foreground">Constituent history includes dates before CIP inception; it is not a CIP index backtest. BARD and CRO histories are unavailable in the supplied snapshot.</p></div>;
}