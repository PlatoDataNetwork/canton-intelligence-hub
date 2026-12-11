import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trafficWindow, type TrafficDay, type TrafficRange } from "./traffic-series";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const METRICS = [{ key: "activeUsers", label: "Active users" }, { key: "newUsers", label: "New users" }, { key: "sessions", label: "Sessions" }, { key: "screenPageViews", label: "Page views" }] as const;

export function TrafficSeries({ rows, endDate, startDate }: { rows: TrafficDay[]; endDate: string; startDate: string }) {
  const [range, setRange] = useState<TrafficRange>("30");
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const [metric, setMetric] = useState<(typeof METRICS)[number]>(METRICS[0]);
  const [table, setTable] = useState(false);
  const window = trafficWindow(rows, range, start, end, endDate);
  return <section className="seo-traffic-series" aria-label="Traffic time series">
    <div className="seo-traffic-toolbar">
      <h2>Traffic time series</h2>
      <div className="seo-traffic-controls" role="group" aria-label="Time range">
        {([["1", "24HR"], ["7", "7D"], ["14", "14D"], ["30", "30 Day"], ["custom", "Custom"]] as const).map(([value, label]) => <Button key={value} size="sm" variant="outline" aria-pressed={range === value} onClick={() => setRange(value)}>{label}</Button>)}
      </div>
    </div>
    {range === "custom" && <div className="seo-traffic-dates">
      <label>From<Input type="date" aria-label="Traffic start date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>To<Input type="date" aria-label="Traffic end date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
    </div>}
    <div className="seo-traffic-kpis" role="group" aria-label="Traffic metric">
      {METRICS.map((m) => { const total = window.rows.reduce((a, r) => a + (r[m.key] ?? 0), 0); const avg = window.rows.length ? total / window.rows.length : 0; return <button type="button" key={m.key} aria-pressed={metric.key === m.key} onClick={() => setMetric(m)} className="seo-traffic-kpi"><span>{m.label}</span><strong>{total.toLocaleString("en-US")}</strong><small>{Math.round(avg).toLocaleString("en-US")} / day avg · sum of daily values</small></button>; })}
    </div>
    <div className="seo-traffic-toolbar">
      <div className="seo-traffic-controls" role="group" aria-label="Time series view">
        <Button size="sm" variant="outline" aria-pressed={!table} onClick={() => setTable(false)}>Chart</Button>
        <Button size="sm" variant="outline" aria-pressed={table} onClick={() => setTable(true)}>Daily data</Button>
      </div>
    </div>
    <p className="seo-mut" role="status">{window.error ?? `${window.from} → ${window.to} · ${window.rows.length} observed days · ${metric.label}`}</p>
    {window.error ? <p role="alert" className="seo-mut">{window.error}</p> : !window.rows.length ? <p className="seo-mut">No observations in this date range.</p> : table ? <div className="seo-scroll"><table className="seo-t"><thead><tr><th>Date</th>{METRICS.map((m) => <th className="r" key={m.key}>{m.label}</th>)}</tr></thead><tbody>{window.rows.map((r) => <tr key={r.date}><td>{r.date}</td>{METRICS.map((m) => <td className="r" key={m.key}>{r[m.key]?.toLocaleString("en-US") ?? "—"}</td>)}</tr>)}</tbody></table></div> : <div className="seo-traffic-chart" role="img" aria-label={`${metric.label} by day`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={window.rows} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
      <defs><linearGradient id="traffic-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--lime, #e6ff6a)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--lime, #e6ff6a)" stopOpacity={0} /></linearGradient></defs>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="date" tickFormatter={(v) => fmtDay(String(v))} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={30} />
      <YAxis allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
      <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 4" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)" }} labelFormatter={(v) => fmtDay(String(v), true)} formatter={(v) => [Number(v).toLocaleString("en-US"), metric.label]} />
      <Area type="monotone" dataKey={metric.key} stroke="var(--lime, #e6ff6a)" strokeWidth={2.5} fill="url(#traffic-fill)" dot={window.rows.length < 3 ? { r: 4 } : false} activeDot={{ r: 5 }} isAnimationActive={false} connectNulls />
    </AreaChart></ResponsiveContainer></div>}
  </section>;
}
const fmtDay = (d: string, long = false) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(long ? { year: "numeric", weekday: "short" } : {}), timeZone: "UTC" });
