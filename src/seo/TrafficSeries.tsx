import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trafficWindow, type TrafficDay, type TrafficRange } from "./traffic-series";

const METRICS = [{ key: "activeUsers", label: "Active users" }, { key: "newUsers", label: "New users" }, { key: "sessions", label: "Sessions" }, { key: "screenPageViews", label: "Page views" }] as const;

export function TrafficSeries({ rows, endDate, startDate }: { rows: TrafficDay[]; endDate: string; startDate: string }) {
  const [range, setRange] = useState<TrafficRange>("30");
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const [metric, setMetric] = useState<(typeof METRICS)[number]>(METRICS[0]);
  const [table, setTable] = useState(false);
  const window = trafficWindow(rows, range, start, end, endDate);
  const max = Math.max(1, ...window.rows.map((r) => r[metric.key] ?? 0));
  const points = window.rows.map((r, i) => ({ date: r.date, value: r[metric.key], x: 24 + i * 552 / Math.max(1, window.rows.length - 1), y: 156 - (r[metric.key] ?? 0) * 128 / max }));
  const path = points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  return <section className="seo-traffic-series" aria-label="Traffic time series">
    <div className="seo-traffic-toolbar">
      <h2>Traffic time series</h2>
      <div className="seo-traffic-controls" role="group" aria-label="Time range">
        {(["7", "14", "30", "all", "custom"] as const).map((value) => <Button key={value} size="sm" variant="outline" aria-pressed={range === value} onClick={() => setRange(value)}>{value === "all" ? "All available" : value === "custom" ? "Custom" : `${value} days`}</Button>)}
      </div>
    </div>
    {range === "custom" && <div className="seo-traffic-dates">
      <label>From<Input type="date" aria-label="Traffic start date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>To<Input type="date" aria-label="Traffic end date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
    </div>}
    <div className="seo-traffic-toolbar">
      <div className="seo-traffic-controls" role="group" aria-label="Traffic metric">
        {METRICS.map((m) => <Button key={m.key} size="sm" variant="ghost" aria-pressed={metric.key === m.key} onClick={() => setMetric(m)}>{m.label}</Button>)}
      </div>
      <div className="seo-traffic-controls" role="group" aria-label="Time series view">
        <Button size="sm" variant="outline" aria-pressed={!table} onClick={() => setTable(false)}>Chart</Button>
        <Button size="sm" variant="outline" aria-pressed={table} onClick={() => setTable(true)}>Daily data</Button>
      </div>
    </div>
    <p className="seo-mut" role="status">{window.error ?? `${window.from} → ${window.to} · ${window.rows.length} observed days · ${metric.label}`}</p>
    {window.error ? <p role="alert" className="seo-mut">{window.error}</p> : !points.length ? <p className="seo-mut">No observations in this date range.</p> : table ? <div className="seo-scroll"><table className="seo-t"><thead><tr><th>Date</th>{METRICS.map((m) => <th className="r" key={m.key}>{m.label}</th>)}</tr></thead><tbody>{window.rows.map((r) => <tr key={r.date}><td>{r.date}</td>{METRICS.map((m) => <td className="r" key={m.key}>{r[m.key]?.toLocaleString("en-US") ?? "—"}</td>)}</tr>)}</tbody></table></div> : <svg className="seo-chart" viewBox="0 0 600 180" role="img" aria-label={`${metric.label}, ${window.from} to ${window.to}, ${points.length} daily observations`}>
      {[0, .5, 1].map((v) => <line key={v} className="seo-traffic-grid" x1="24" x2="576" y1={156 - v * 128} y2={156 - v * 128} />)}
      <path className="ln" d={path} />
      {points.map((p) => <circle key={p.date} cx={p.x} cy={p.y} r="3" className="seo-traffic-point"><title>{p.date}: {p.value?.toLocaleString("en-US") ?? "Unavailable"} {metric.label.toLowerCase()}</title></circle>)}
      <text x="24" y="15">{max.toLocaleString("en-US")}</text>
      <text x="24" y="176">{window.from}</text><text x="576" y="176" textAnchor="end">{window.to}</text>
    </svg>}
  </section>;
}