import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { compact, num, pct, stampLabel, type Group, type Stamp } from "./model";

/** Arrow keys move between marks, so a chart of 180 days is one tab stop, not 180. */
function useRoving(count: number, start: number) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(start);
  const current = Math.min(Math.max(at, 0), Math.max(0, count - 1));
  const go = (i: number) => { const n = Math.min(count - 1, Math.max(0, i)); setAt(n); box.current?.querySelector<HTMLElement>(`[data-i="${n}"]`)?.focus(); };
  const onKeyDown = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: current + 1, ArrowUp: current + 1, ArrowLeft: current - 1, ArrowDown: current - 1, Home: 0, End: count - 1 };
    const to = step[e.key]; if (to === undefined) return;
    e.preventDefault(); go(to);
  };
  return { box, current, setAt, onKeyDown };
}
const niceMax = (v: number) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 7.5, 10].map((m) => m * p).find((m) => m >= v) ?? v; };

export type Part = { name: string; value: number; tone: string };
export type Col = { key: string; label: string; value: number; tick?: string; note?: string; partial?: boolean; parts?: Part[] };
export function Columns({ cols, label, unit, onPick, selected, height = 190, format = num }: {
  cols: Col[]; label: string; unit: string; onPick?: (key: string) => void; selected?: string | undefined; height?: number; format?: (n: number) => string;
}) {
  const { box, current, setAt, onKeyDown } = useRoving(cols.length, cols.length - 1);
  const [tip, setTip] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...cols.map((c) => c.value))), every = Math.max(1, Math.ceil(cols.length / 6));
  const shown = tip === null ? undefined : cols[tip];
  if (!cols.length) return <p className="nx-empty">Nothing to chart for these filters.</p>;
  return <div className="nx-cols" style={{ height }}>
    <div className="nx-yaxis" aria-hidden="true">{[1, 0.5, 0].map((f) => <span key={f} style={{ bottom: `${f * 100}%` }}>{f ? compact(max * f) : "0"}</span>)}</div>
    <div className="nx-plot" ref={box} role="group" aria-label={`${label}. Use the arrow keys to move between bars.`} onKeyDown={onKeyDown} onPointerLeave={() => setTip(null)}>
      {cols.map((c, i) => <button type="button" key={c.key} data-i={i} tabIndex={i === current ? 0 : -1} aria-pressed={onPick ? selected === c.key : undefined}
        aria-label={`${c.label}: ${format(c.value)} ${unit}${c.partial ? ", still counting" : ""}${c.parts ? `. ${c.parts.filter((p) => p.value).map((p) => `${p.name} ${p.value}`).join(", ")}` : ""}`}
        className={`nx-col${selected && selected !== c.key ? " off" : ""}${c.partial ? " partial" : ""}${onPick ? "" : " flat"}`}
        onPointerEnter={() => setTip(i)} onFocus={() => { setAt(i); setTip(i); }} onBlur={() => setTip(null)} onClick={() => onPick?.(c.key)}>
        {c.parts ? <span className="nx-stack" style={{ height: `${(c.value / max) * 100}%` }}>{c.parts.filter((p) => p.value > 0).map((p) => <i key={p.name} style={{ flexGrow: p.value, background: p.tone }} />)}</span>
          : <i style={{ height: `${Math.max(c.value ? 1 : 0, (c.value / max) * 100)}%` }} />}
      </button>)}
      {shown && tip !== null && <div className="nx-tip" style={{ left: `${((tip + 0.5) / cols.length) * 100}%`, transform: `translateX(-${Math.round(((tip + 0.5) / cols.length) * 100)}%)` }}>
        <b>{format(shown.value)} {unit}</b><span>{shown.label}{shown.partial ? ", still counting" : ""}</span>
        {shown.parts?.filter((p) => p.value > 0).map((p) => <span key={p.name}><i className="nx-key" style={{ background: p.tone }} />{p.name} {num(p.value)}</span>)}
        {shown.note && <span>{shown.note}</span>}
      </div>}
    </div>
    <div className="nx-xaxis" aria-hidden="true">{cols.map((c, i) => i % every === 0 && i <= cols.length - every * 0.6 ? <span key={c.key} style={{ left: `${((i + 0.5) / cols.length) * 100}%` }}>{c.tick ?? c.label}</span> : null)}</div>
  </div>;
}

/** Ranked magnitudes. Each row is a filter button when `onPick` is given. */
export function Bars({ groups, total, onPick, selected, limit = 8, format = num, share = true, empty = "Nothing matches these filters." }: {
  groups: Group[]; total?: number; onPick?: (key: string) => void; selected?: string | undefined; limit?: number; format?: (n: number) => string; share?: boolean; empty?: string;
}) {
  const [all, setAll] = useState(false);
  const list = all ? groups : groups.slice(0, limit), max = Math.max(1e-12, ...groups.map((g) => g.value)), sum = total ?? groups.reduce((a, g) => a + g.value, 0);
  if (!groups.length) return <p className="nx-empty">{empty}</p>;
  return <>
    <ul className="nx-bars">{list.map((g) => {
      const inner = <><span className="nx-bl" title={g.label}>{g.label}</span><span className="nx-bv">{format(g.value)}{share && sum > 0 && <small>{pct((g.value / sum) * 100, g.value / sum < 0.1 ? 1 : 0)}</small>}</span><span className="nx-bt"><i style={{ width: `${(g.value / max) * 100}%` }} /></span></>;
      return <li key={g.key}>{onPick ? <button type="button" className={selected && selected !== g.key ? "off" : ""} aria-pressed={selected === g.key} onClick={() => onPick(g.key)}>{inner}</button> : <div>{inner}</div>}</li>;
    })}</ul>
    {groups.length > limit && <button type="button" className="nx-text" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${groups.length}`}</button>}
  </>;
}

export type Point = { key: string; label: string; value: number };
export function Line({ points, label, format, onPick, height = 74 }: { points: Point[]; label: string; format: (n: number) => string; onPick?: (key: string) => void; height?: number }) {
  const [at, setAt] = useState<number | null>(null);
  if (points.length < 2) return <p className="nx-empty">Not enough points yet.</p>;
  const vals = points.map((p) => p.value), lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || Math.abs(hi) || 1;
  const x = (i: number) => (i / (points.length - 1)) * 100, y = (v: number) => (hi === lo ? 50 : 92 - ((v - lo) / span) * 84);
  const i = at ?? points.length - 1, p = points[i]!;
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); setAt(Math.min(points.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1)))); }
    else if ((e.key === "Enter" || e.key === " ") && onPick) { e.preventDefault(); onPick(p.key); }
  };
  return <div className="nx-line">
    <p><b>{format(p.value)}</b><span>{p.label}</span></p>
    <div className="nx-lplot" style={{ height }} tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={i} aria-valuetext={`${p.label}: ${format(p.value)}`}
      onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)} onClick={() => onPick?.(p.key)}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(points.length - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (points.length - 1))))); }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={points.map((q, k) => `${x(k)},${y(q.value)}`).join(" ")} /></svg>
      <i style={{ left: `${x(i)}%`, top: `${y(p.value)}%` }} />
    </div>
    <p className="nx-range"><span>Low {format(lo)}</span><span>High {format(hi)}</span></p>
  </div>;
}

export function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values), s = hi - lo || 1;
  return <svg className="nx-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polyline points={values.map((v, i) => `${(i / (values.length - 1)) * 100},${22 - ((v - lo) / s) * 20}`).join(" ")} /></svg>;
}

export function Card({ title, note, children, wide }: { title: string; note?: ReactNode; children: ReactNode; wide?: boolean }) {
  return <section className={`nx-card${wide ? " wide" : ""}`}><h3>{title}</h3>{note && <p className="nx-note">{note}</p>}{children}</section>;
}
export function Loading({ label, tall }: { label: string; tall?: boolean }) {
  return <div className={`nx-loading${tall ? " tall" : ""}`} role="status"><span>{label}</span></div>;
}
export function Failed({ what, retry }: { what: string; retry: () => void }) {
  return <div className="nx-failed" role="alert"><p>{what} did not load. The public chain service may be busy.</p><button type="button" className="nx-btn" onClick={retry}>Try again</button></div>;
}

/** Says so when any figure in view comes from an older copy. */
export function Older({ asOf }: { asOf: Record<string, Stamp> }) {
  const at = Object.values(asOf).filter((a) => a.stale).map((a) => a.at).sort()[0];
  return at ? <p className="nx-stale" role="status">The live chain service is not answering for every figure here. Some are from {stampLabel(at)}. This page will keep trying.</p> : null;
}

export function useTheme(): string {
  const read = () => document.documentElement.dataset["theme"] ?? "dark";
  const [t, setT] = useState(read);
  useEffect(() => { const o = new MutationObserver(() => setT(read())); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] }); return () => o.disconnect(); }, []);
  return t;
}
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null), [w, setW] = useState(0);
  useEffect(() => { const el = ref.current; if (!el) return; const o = new ResizeObserver(([e]) => setW(Math.round(e?.contentRect.width ?? 0))); o.observe(el); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}
