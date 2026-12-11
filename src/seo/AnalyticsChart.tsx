import { useState } from "react";

type ChartRow = { date: string; values: Record<string, number | undefined> };
type ChartMetric = { key: string; label: string };

/** Hover, keyboard and touch all read the same saved daily observations. */
export function AnalyticsChart({ rows, metric, metrics }: { rows: ChartRow[]; metric: ChartMetric; metrics: readonly ChartMetric[] }) {
  const [activeDate, setActiveDate] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.values[metric.key] ?? 0));
  const points = rows.map((row, i) => ({ ...row, x: 24 + i * 552 / Math.max(1, rows.length - 1), y: 156 - (row.values[metric.key] ?? 0) * 128 / max }));
  const active = points.find((p) => p.date === activeDate);
  let connected = false;
  const path = points.map((p) => {
    if (p.values[metric.key] == null) { connected = false; return ""; }
    const segment = `${connected ? "L" : "M"}${p.x},${p.y}`;
    connected = true;
    return segment;
  }).join(" ");
  const valueText = (v: number | undefined) => v == null ? "Unavailable" : v.toLocaleString("en-US");
  if (!points.length) return <p className="seo-mut">No observations in this date range.</p>;
  return <div className="seo-interactive-chart" onMouseLeave={() => setActiveDate(null)}>
    <div className="seo-chart-readout" aria-live="polite">
      {active && <div role="tooltip" className="seo-chart-tooltip"><strong>{active.date} · UTC</strong><dl>{metrics.map((m) => <div key={m.key}><dt>{m.label}</dt><dd>{valueText(active.values[m.key])}</dd></div>)}</dl></div>}
    </div>
    <svg className="seo-chart" viewBox="0 0 600 180" role="group" aria-label={`${metric.label} daily observations`}>
      {[0, .5, 1].map((v) => <line key={v} className="seo-traffic-grid" x1="24" x2="576" y1={156 - v * 128} y2={156 - v * 128} />)}
      <path className="ln" d={path} />
      {active && <line className="seo-chart-crosshair" x1={active.x} x2={active.x} y1="24" y2="156" />}
      {points.map((p, i) => <g key={p.date}>
        {p.values[metric.key] != null && <circle cx={p.x} cy={p.y} r={activeDate === p.date ? 5 : 3} className="seo-traffic-point" />}
        <rect className="seo-chart-hit" x={i === 0 ? 12 : ((points[i - 1]?.x ?? p.x) + p.x) / 2} y="20" width={points.length === 1 ? 576 : (i === 0 || i === points.length - 1 ? 12 : 0) + 552 / Math.max(1, points.length - 1) / (i === 0 || i === points.length - 1 ? 2 : 1)} height="140" tabIndex={0} role="button" aria-label={`${p.date}: ${valueText(p.values[metric.key])} ${metric.label}`} onMouseEnter={() => setActiveDate(p.date)} onFocus={() => setActiveDate(p.date)} onBlur={() => setActiveDate(null)} onClick={() => setActiveDate(p.date)} onKeyDown={(e) => { if (e.key === "Escape") setActiveDate(null); if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveDate(p.date); } }} />
      </g>)}
      <text x="24" y="15">{max.toLocaleString("en-US")}</text>
      <text x="24" y="176">{points[0]?.date}</text><text x="576" y="176" textAnchor="end">{points.at(-1)?.date}</text>
    </svg>
  </div>;
}