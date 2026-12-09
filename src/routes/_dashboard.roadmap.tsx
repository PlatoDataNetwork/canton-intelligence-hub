import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AS_OF, MILESTONES, STATUS, THEMES, type Milestone, type Status, type Theme } from "@/roadmap/roadmap-data";
import "@/roadmap/roadmap.css";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

const T = "Canton Network Roadmap — CantonSignals";
const D = "Interactive Canton Network roadmap: protocol upgrades, CIPs, Canton Coin rewards and institutional milestones with status and sources.";
export const Route = createFileRoute("/_dashboard/roadmap")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: RoadmapPage,
});

const THEME_KEYS = Object.keys(THEMES) as Theme[];
const STATUS_KEYS = Object.keys(STATUS) as Status[];
const START = Date.UTC(2023, 0, 1), END = Date.UTC(2027, 6, 1), MONTH = 30.44 * 86400e3;
const fmtDate = (m: Milestone) => m.label ?? new Date(m.date + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function RoadmapPage() {
  const [themes, setThemes] = useState<Set<Theme>>(new Set(THEME_KEYS));
  const [statuses, setStatuses] = useState<Set<Status>>(new Set(STATUS_KEYS));
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string>("lsu1");
  const [ppm, setPpm] = useState(34); // pixels per month
  const scroller = useRef<HTMLDivElement>(null);
  const ppmRef = useRef(ppm); ppmRef.current = ppm;

  const visible = useMemo(() => MILESTONES.filter((m) => themes.has(m.theme) && statuses.has(m.status) && (!q || (m.title + " " + m.summary).toLowerCase().includes(q.toLowerCase()))), [themes, statuses, q]);
  const current = MILESTONES.find((m) => m.id === sel) ?? null;
  const width = ((END - START) / MONTH) * ppm;
  const x = (iso: string, p = ppm) => ((Date.parse(iso + "T00:00:00Z") - START) / MONTH) * p;
  const todayX = x(AS_OF);

  const zoomTo = (next: number, anchor?: number) => {
    const el = scroller.current; const p = ppmRef.current; const n = clamp(next, 10, 120);
    if (!el) return setPpm(n);
    const a = anchor ?? el.clientWidth / 2; const worldX = (el.scrollLeft + a) / p;
    setPpm(n); requestAnimationFrame(() => { el.scrollLeft = worldX * n - a; });
  };
  useEffect(() => {
    const el = scroller.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // horizontal scroll pans natively
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomTo(ppmRef.current * Math.exp(-dy * 0.002), e.clientX - el.getBoundingClientRect().left);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    requestAnimationFrame(() => { el.scrollLeft = todayX - el.clientWidth * 0.7; });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // drag to pan
  const drag = useRef<{ x: number; s: number } | null>(null);

  const select = (id: string) => {
    setSel(id); const m = MILESTONES.find((k) => k.id === id); const el = scroller.current;
    if (m && el) el.scrollTo({ left: x(m.date) - el.clientWidth / 2, behavior: "smooth" });
  };
  const step = (dir: 1 | -1) => {
    const list = [...visible].sort((a, b) => a.date.localeCompare(b.date)); const i = list.findIndex((m) => m.id === sel);
    const n = list[clamp(i + dir, 0, list.length - 1)]; if (n) select(n.id);
  };
  const toggle = <K,>(set: Set<K>, k: K, fn: (s: Set<K>) => void) => { const n = new Set(set); n.has(k) ? n.delete(k) : n.add(k); fn(n.size ? n : set); };

  const layout = useMemo(() => THEME_KEYS.map((t) => {
    const ends: number[] = [];
    const items = visible.filter((m) => m.theme === t).sort((a, b) => a.date.localeCompare(b.date)).map((m) => {
      const px = x(m.date); let row = ends.findIndex((e) => e < px); if (row < 0) { row = ends.length; ends.push(0); }
      ends[row] = px + 180; return { m, px, row };
    });
    return { t, items, h: Math.max(1, ends.length) * 38 + 16 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [visible, ppm]);
  const years = []; for (let y = 2023; y <= 2027; y++) years.push(y);
  const months = Math.round((END - START) / MONTH);
  const progress = THEME_KEYS.map((t) => { const all = MILESTONES.filter((m) => m.theme === t); return { t, all: all.length, done: all.filter((m) => m.status === "done").length, prog: all.filter((m) => m.status === "progress").length }; });
  const totals = STATUS_KEYS.map((s) => [s, MILESTONES.filter((m) => m.status === s).length] as const);

  return (
    <div className="rm">
      <header className="rm-head">
        <PageHeader as="div" className="page-head-inset" eyebrow="Canton Network · Roadmap" primary="From announcement" secondary="to always-on upgrades." lede="Protocol releases, governance votes, Canton Coin reward changes and institutional milestones on one zoomable timeline. Every item links to its public source; in-progress and planned items are published targets, not confirmations." />
        <div className="rm-totals">{totals.map(([s, n]) => <div key={s} className={`rm-total s-${s}`}><b>{n}</b><span>{STATUS[s]}</span></div>)}</div>
      </header>

      <section className="rm-progress" aria-label="Progress by theme">
        {progress.map((p) => (
          <button key={p.t} className={`rm-pcard t-${p.t} ${themes.has(p.t) ? "" : "off"}`} onClick={() => toggle(themes, p.t, setThemes)} aria-pressed={themes.has(p.t)}>
            <span>{THEMES[p.t]}</span>
            <b>{p.done}/{p.all}</b>
            <i className="rm-bar"><em style={{ width: `${(p.done / p.all) * 100}%` }} /><u style={{ width: `${(p.prog / p.all) * 100}%` }} /></i>
          </button>
        ))}
      </section>

      <div className="rm-tools">
        <div className="rm-chips" role="group" aria-label="Status filter">
          {STATUS_KEYS.map((s) => <button key={s} className={`rm-chip s-${s}`} aria-pressed={statuses.has(s)} onClick={() => toggle(statuses, s, setStatuses)}><i />{STATUS[s]}</button>)}
        </div>
        <Input className="rm-search" placeholder="Search milestones…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search milestones" />
        <div className="rm-zoom">
          <button onClick={() => zoomTo(ppm / 1.4)} aria-label="Zoom out">−</button>
          <span>{ppm < 22 ? "Years" : ppm < 60 ? "Quarters" : "Months"}</span>
          <button onClick={() => zoomTo(ppm * 1.4)} aria-label="Zoom in">+</button>
          <button onClick={() => { const el = scroller.current; el?.scrollTo({ left: todayX - (el.clientWidth * 0.5), behavior: "smooth" }); }}>Today</button>
        </div>
      </div>

      <div className="rm-timeline">
        <div className="rm-lanes-label">{layout.map(({ t, h }) => <div key={t} className={`t-${t}`} style={{ height: h }}><i />{THEMES[t]}</div>)}</div>
        <div className="rm-scroll" ref={scroller}
          onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; drag.current = { x: e.clientX, s: scroller.current!.scrollLeft }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (drag.current && scroller.current) scroller.current.scrollLeft = drag.current.s - (e.clientX - drag.current.x); }}
          onPointerUp={() => { drag.current = null; }}>
          <div className="rm-canvas" style={{ width }}>
            <div className="rm-axis">
              {years.map((y) => <span key={y} className="rm-year" style={{ left: x(`${y}-01-01`) }}>{y}</span>)}
              {ppm >= 22 && Array.from({ length: months }, (_, i) => { const d = new Date(Date.UTC(2023, i, 1)); const mo = d.getUTCMonth(); if (mo === 0 || (ppm < 60 && mo % 3)) return null; return <span key={i} className="rm-tick" style={{ left: (i) * ppm }}>{ppm < 60 ? `Q${mo / 3 + 1}` : d.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}</span>; })}
            </div>
            <div className="rm-today" style={{ left: todayX }}><span>Today</span></div>
            {layout.map(({ t, h, items }) => (
              <div key={t} className={`rm-lane t-${t}`} style={{ height: h }}>
                {items.map(({ m, px, row }) => (
                  <button key={m.id} className={`rm-node s-${m.status} ${sel === m.id ? "on" : ""}`} style={{ left: px, top: 8 + row * 38 }} onClick={() => select(m.id)} title={m.title}>
                    <i /><span><small>{fmtDate(m)}</small>{m.title}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="rm-hint">Drag to pan · Ctrl/⌘ + scroll or pinch to zoom · ← → keys step through milestones</p>

      <div className="rm-body">
        {current && (
          <article className={`rm-detail t-${current.theme}`} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
            <div className="rm-detail-top">
              <span className={`rm-badge s-${current.status}`}>{STATUS[current.status]}</span>
              <span className="rm-theme">{THEMES[current.theme]}</span>
              <span className="rm-date">{fmtDate(current)}</span>
            </div>
            <h2>{current.title}</h2>
            <p>{current.summary}</p>
            <h3>Sources</h3>
            <ul>{current.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name} ↗</a></li>)}</ul>
            <div className="rm-nav"><button onClick={() => step(-1)}>← Previous</button><button onClick={() => step(1)}>Next →</button></div>
          </article>
        )}
        <ol className="rm-list">
          {[...visible].sort((a, b) => b.date.localeCompare(a.date)).map((m) => (
            <li key={m.id}><button className={`t-${m.theme} ${sel === m.id ? "on" : ""}`} onClick={() => select(m.id)}>
              <span className={`rm-dot s-${m.status}`} /><small>{fmtDate(m)}</small><b>{m.title}</b><em>{STATUS[m.status]}</em>
            </button></li>
          ))}
          {!visible.length && <li className="rm-empty">No milestones match these filters.</li>}
        </ol>
      </div>
      <p className="rm-src">Compiled from Canton announcements, CIPs, release notes and forum notices as of {AS_OF}. Canton publishes no official dated roadmap; forward items reflect stated targets.</p>
    </div>
  );
}
