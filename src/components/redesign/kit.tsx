import { useEffect, useState, type ReactNode } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

/** Large or compact KPI tile. `accent` marks the single headline figure. */
export function Kpi({ label, value, note, href, accent, size = "md", children }: { label: string; value: ReactNode; note?: ReactNode; href?: string; accent?: boolean; size?: "lg" | "md" | "sm"; children?: ReactNode }) {
  const body = <><span className="rd-kpi-l">{label}</span><b className="rd-kpi-v">{value}</b>{note && <span className="rd-kpi-n">{note}</span>}{children}</>;
  const cls = cn("rd-kpi", `rd-kpi-${size}`, accent && "is-accent", href && "is-link");
  return href ? <a className={cls} href={href}>{body}</a> : <div className={cls}>{body}</div>;
}

export function Panel({ title, sub, tools, foot, className, children, id }: { title: ReactNode; sub?: ReactNode; tools?: ReactNode; foot?: ReactNode; className?: string; children: ReactNode; id?: string }) {
  return (
    <section className={cn("rd-panel", className)} id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      <header className="rd-panel-h"><div><h2 id={id ? `${id}-h` : undefined}>{title}</h2>{sub && <p>{sub}</p>}</div>{tools && <div className="rd-panel-tools">{tools}</div>}</header>
      {children}
      {foot && <footer className="rd-panel-f">{foot}</footer>}
    </section>
  );
}

export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="rd-seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export const Chip = ({ children, tone = "", title }: { children: ReactNode; tone?: "" | "brand" | "good" | "blue" | "warn" | "quiet"; title?: string }) => <span className={cn("rd-chip", tone && `t-${tone}`)} title={title}>{children}</span>;
export const Source = ({ children }: { children: ReactNode }) => <span className="rd-src"><i />{children}</span>;

function useMounted() { const [m, s] = useState(false); useEffect(() => s(true), []); return m; }
const tipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 6, color: "var(--popover-foreground)", fontSize: 12, fontFamily: "var(--font-mono)" };

/** Monthly area series. Data is passed through untouched. */
export function TrendChart({ data, unit, height = 260 }: { data: { m: string; commits: number }[]; unit: string; height?: number }) {
  const ok = useMounted();
  if (!data.length) return <p className="rd-empty">No monthly observations in the snapshot.</p>;
  return (
    <div className="rd-chart" style={{ height }} role="img" aria-label={`${unit} per month, ${data[0]!.m} to ${data[data.length - 1]!.m}; peak ${Math.max(...data.map((d) => d.commits)).toLocaleString()}`}>
      {ok && <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs><linearGradient id="rdArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--brand)" stopOpacity={0.45} /><stop offset="100%" stopColor="var(--brand)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="m" tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={28} />
          <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} width={48} allowDecimals={false} />
          <Tooltip contentStyle={tipStyle} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} formatter={(v: number) => [v.toLocaleString(), unit]} labelFormatter={(l: string) => `Month ${l}`} />
          <Area type="monotone" dataKey="commits" stroke="var(--brand-ink)" strokeWidth={2} fill="url(#rdArea)" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>}
    </div>
  );
}

/** Ranked horizontal bars; every row is a real link to the filtered registry. */
export function RankBars({ rows, unit, max = 12 }: { rows: { label: string; v: number; href?: string }[]; unit: string; max?: number }) {
  const [all, setAll] = useState(false);
  const top = Math.max(1, ...rows.map((r) => r.v)), shown = all ? rows : rows.slice(0, max);
  return (
    <div className="rd-rank">
      <ol>{shown.map((r) => {
        const inner = <><span className="rd-rank-l">{r.label}</span><span className="rd-rank-t"><i style={{ width: `${(r.v / top) * 100}%` }} /></span><b>{r.v.toLocaleString()}</b></>;
        return <li key={r.label}>{r.href ? <a href={r.href} aria-label={`${r.label}: ${r.v} ${unit}`}>{inner}</a> : <div aria-label={`${r.label}: ${r.v} ${unit}`}>{inner}</div>}</li>;
      })}</ol>
      {rows.length > max && <button type="button" className="rd-linkbtn" onClick={() => setAll(!all)}>{all ? "Show top " + max : `Show all ${rows.length}`}</button>}
    </div>
  );
}

const DONUT = ["var(--brand)", "var(--info)", "var(--warning)", "var(--chart-violet)", "var(--negative)"];
/** Share-of-total donut for a true partition (each record counted once). */
export function Donut({ parts, center, label }: { parts: { label: string; v: number; href?: string }[]; center: ReactNode; label: string }) {
  const ok = useMounted(), total = parts.reduce((a, p) => a + p.v, 0) || 1;
  return (
    <div className="rd-donut">
      <div className="rd-donut-c" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.v}`).join(", ")}`}>
        {ok && <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={parts} dataKey="v" nameKey="label" innerRadius="68%" outerRadius="100%" stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>{parts.map((p, i) => <Cell key={p.label} fill={DONUT[i % DONUT.length]} />)}</Pie><Tooltip contentStyle={tipStyle} formatter={(v: number, n: string) => [`${v.toLocaleString()} (${((v / total) * 100).toFixed(1)}%)`, n]} /></PieChart></ResponsiveContainer>}
        <div className="rd-donut-m">{center}</div>
      </div>
      <ul>{parts.map((p, i) => <li key={p.label}><i style={{ background: DONUT[i % DONUT.length] }} />{p.href ? <a href={p.href}>{p.label}</a> : <span>{p.label}</span>}<b>{p.v.toLocaleString()}</b><em>{((p.v / total) * 100).toFixed(0)}%</em></li>)}</ul>
    </div>
  );
}

/** Vertical bars for small ordered series (e.g. adoption ladder). */
export function ColumnChart({ rows, unit, height = 200 }: { rows: { label: string; v: number }[]; unit: string; height?: number }) {
  const ok = useMounted();
  return <div className="rd-chart" style={{ height }} role="img" aria-label={rows.map((r) => `${r.label} ${r.v} ${unit}`).join(", ")}>{ok && <ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} /><XAxis dataKey="label" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} interval={0} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} /><Tooltip contentStyle={tipStyle} cursor={{ fill: "var(--rd-fill)" }} formatter={(v: number) => [v.toLocaleString(), unit]} /><Bar dataKey="v" fill="var(--info)" radius={[3, 3, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer>}</div>;
}

/** Score 0–100 meter used for momentum and record completeness. */
export const Meter = ({ v, label }: { v: number | null; label: string }) => v == null ? <span className="rd-na">—</span> : <span className="rd-meter" role="meter" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}><i style={{ width: `${Math.max(0, Math.min(100, v))}%` }} /><b>{v.toFixed(v >= 100 ? 0 : 1).replace(/\.0$/, "")}</b></span>;

/** Sticky in-page section navigation that highlights the section in view. */
export function SectionNav({ items, label }: { items: [string, string][]; label: string }) {
  const [on, setOn] = useState(items[0]?.[0] ?? "");
  useEffect(() => {
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setOn(v.target.id); }, { rootMargin: "-120px 0px -60% 0px" });
    items.forEach(([id]) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [items]);
  return <nav className="rd-secnav" aria-label={label}>{items.map(([id, l]) => <a key={id} href={`#${id}`} aria-current={on === id ? "true" : undefined} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); setOn(id); }}>{l}</a>)}</nav>;
}

export function Avatar({ name, logo, size = 40 }: { name: string; logo?: string | undefined; size?: number }) {
  const [bad, setBad] = useState(false);
  return logo && !bad ? <img className="rd-ava" src={logo} alt="" width={size} height={size} loading="lazy" onError={() => setBad(true)} style={{ width: size, height: size }} /> : <span className="rd-ava ph" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>{name.slice(0, 1).toUpperCase()}</span>;
}
