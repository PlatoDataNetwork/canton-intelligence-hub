import { useEffect, useId, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { GitCompareArrows, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { chartAxis, chartTooltipProps } from "./chartTheme";
import { REFERENCE_RANGES, referenceChartData, type PricePoint } from "./reference-chart-data";
import "./index-chart.css";
const ids: Record<string, string> = { CC: "canton-network", CBTC: "bitsafe-bridged-wrapped-bitcoin-canton", LINK: "chainlink", ZRO: "layerzero", PYTH: "pyth-network", RED: "redstone-oracles", W: "wormhole", SOLV: "solv-protocol", FRAX: "frax-share", WCT: "connect-token-wct", GOATED: "goat-network" };
type History = { generated: string; prices: Record<string, PricePoint[]> };
const colors = ["var(--cip-neon-1)", "var(--cip-neon-2)", "var(--cip-neon-3)", "var(--cip-neon-4)", "var(--cip-neon-5)", "var(--cip-neon-6)"];
export function CipReferenceChart() {
  const [history, setHistory] = useState<History | null>(null);
  const [error, setError] = useState(false);
  const [symbol, setSymbol] = useState("CC");
  const [range, setRange] = useState("All");
  const [compare, setCompare] = useState(true);
  const [enabled, setEnabled] = useState(["LINK", "SOLV", "W", "ZRO", "PYTH"]);
  const fillId = `reference-${useId().replace(/:/g, "")}`;
  useEffect(() => {
    const controller = new AbortController();
    fetch("/canton/data/canton-index-history.json", { signal: controller.signal }).then(async (r) => {
      if (!r.ok) throw new Error("History unavailable");
      const value = await r.json();
      if (!value.prices || typeof value.generated !== "string") throw new Error("Invalid history");
      setHistory(value);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, []);
  const symbols = useMemo(() => compare ? [symbol, ...enabled.filter((s) => s !== symbol)] : [symbol], [symbol, compare, enabled]);
  const data = useMemo(() => referenceChartData(Object.fromEntries(Object.entries(ids).map(([s, id]) => [s, history?.prices[id] ?? []])), symbols, range, compare), [history, symbols, range, compare]);
  const date = (v: number) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return <div className="rounded-lg border border-border bg-card p-5 sm:p-6" data-testid="reference-chart">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-semibold">{symbol} · {compare ? "Constituent comparison" : "USD price"}</h3><p className="mt-1 text-xs text-muted-foreground">Archived source prices · observed {history?.generated ?? "—"}</p></div>
      <Select value={symbol} onValueChange={setSymbol}><SelectTrigger className="w-44" aria-label="Reference chart asset"><SelectValue /></SelectTrigger><SelectContent className="cip-chart-menu">{Object.keys(ids).map((s) => <SelectItem value={s} key={s}>{s}</SelectItem>)}</SelectContent></Select>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div role="group" aria-label="Reference chart range" className="flex flex-wrap gap-1">{REFERENCE_RANGES.map((r) => <Button key={r} size="sm" variant={range === r ? "secondary" : "ghost"} aria-pressed={range === r} onClick={() => setRange(r)}>{r}</Button>)}</div>
      <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs"><GitCompareArrows className="h-4 w-4" /><Switch checked={compare} onCheckedChange={setCompare} aria-label="Compare reference constituents" />Compare</label>
      {compare && <Popover><PopoverTrigger asChild><Button variant="outline" size="sm">{symbols.length} constituents<ChevronDown className="ml-2 h-3 w-3" /></Button></PopoverTrigger><PopoverContent className="cip-chart-menu w-56 p-2" align="end">{Object.keys(ids).filter((s) => s !== symbol).map((s) => <label key={s} className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 text-sm hover:bg-accent"><Checkbox checked={enabled.includes(s)} onCheckedChange={(checked) => setEnabled((v) => checked ? [...v, s] : v.filter((a) => a !== s))} />{s}</label>)}</PopoverContent></Popover>}
      </div>
    </div>
    {compare && <div className="mt-4 flex flex-wrap gap-4 text-xs">{symbols.map((s, i) => <span key={s} className="flex items-center gap-2"><svg width="18" height="3" aria-hidden><path d="M0 1.5h18" stroke={colors[i % colors.length]} strokeWidth="3" /></svg>{s}</span>)}</div>}
    <div className="mt-4 h-[300px] min-w-0 w-full sm:h-[360px]" role="img" aria-label="Archived constituent reference chart">{error || !history || data.length < 2 ? <p className="flex h-full items-center justify-center text-sm text-muted-foreground">{error ? "Archived prices unavailable." : !history ? "Loading archived prices…" : "Not enough shared observations for this selection."}</p> : <ResponsiveContainer width="100%" height="100%"><ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
      <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.2} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0.03} /></linearGradient></defs>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tick={chartAxis} tickFormatter={date} minTickGap={45} axisLine={false} tickLine={false} /><YAxis tick={chartAxis} domain={["auto", "auto"]} width={65} tickFormatter={(v) => compare ? Number(v).toFixed(0) : `$${Number(v).toLocaleString("en-US", { maximumSignificantDigits: 3 })}`} axisLine={false} tickLine={false} />
      <Tooltip {...chartTooltipProps} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 4" }} labelFormatter={(v) => new Date(Number(v)).toLocaleString("en-US", { timeZone: "UTC" })} formatter={(v, name) => [compare ? `${Number(v).toFixed(2)} (base 100)` : `$${Number(v).toLocaleString("en-US", { maximumSignificantDigits: 6 })}`, name]} />
      {compare ? symbols.map((s, i) => <Line key={s} dataKey={s} stroke={colors[i % colors.length]} strokeDasharray={i >= colors.length ? "5 3" : undefined} strokeWidth={2} dot={data.length < 4 ? { r: 3 } : false} activeDot={{ r: 4 }} isAnimationActive={false} />) : <Area dataKey={symbol} stroke="var(--primary)" fill={`url(#${fillId})`} strokeWidth={2} dot={data.length < 4 ? { r: 3 } : false} isAnimationActive={false} />}
    </ComposedChart></ResponsiveContainer>}</div>
    <p className="mt-3 text-[11px] text-muted-foreground">{compare ? "Coins independently normalized to 100 at the first shared observation in the selected range; only matching timestamps are compared. " : "1 Day shows the final 24 hours of the dated archive, not live intraday prices. "}Constituent prices are not CIPX basket performance. BARD and CRO history is unavailable.</p>
  </div>;
}