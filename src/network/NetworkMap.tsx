import { useEffect, useMemo, useRef, useState } from "react";
import { SELF, STATUS_SHORT, countBy, dayLabel, monthLabel, num, pretty, type V } from "./model";
import type { Status } from "@/validators/validator-math";
import { useTheme, useWidth } from "./charts";

/**
 * The network as a field: one dot for each real validator licence. A sector is a sponsor, distance from the
 * centre is the date on the licence, and brightness is how recently the validator was active.
 */
type Dot = { v: V; a: number; t: number; key: string };
type Sector = { key: string; label: string; count: number; from: number; to: number };
const GAP = 0.02, INNER = 0.2, OUTER = 0.9, TAU = Math.PI * 2;

export function layout(all: V[]) {
  const groups = countBy(all, (v) => (v.self ? SELF : v.sponsor), (k) => (k === SELF ? "Self-sponsored" : pretty(k)));
  const min = 0.035, free = TAU - groups.length * (GAP + min), sectors: Sector[] = [], bySponsor = new Map<string, V[]>();
  for (const v of all) { const k = v.self ? SELF : v.sponsor; bySponsor.set(k, [...(bySponsor.get(k) ?? []), v]); }
  const dates = all.map((v) => Date.parse(v.created)).filter(Number.isFinite), t0 = dates.reduce((a, b) => Math.min(a, b), Infinity), t1 = dates.reduce((a, b) => Math.max(a, b), -Infinity);
  const dots: Dot[] = []; let at = -Math.PI / 2;
  for (const g of groups) {
    const w = min + (g.value / all.length) * free;
    sectors.push({ key: g.key, label: g.label, count: g.value, from: at, to: at + w });
    (bySponsor.get(g.key) ?? []).sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)).forEach((v, i) => {
      dots.push({ v, key: g.key, a: at + w * (0.03 + 0.94 * ((i * 0.6180339887) % 1)), t: t1 > t0 ? (Date.parse(v.created) - t0) / (t1 - t0) : 1 });
    });
    at += w + GAP;
  }
  return { sectors, dots, t0, t1 };
}
const TONE: Record<Status, { alpha: number; size: number; hollow: boolean }> = { live: { alpha: 1, size: 1.25, hollow: false }, recent: { alpha: 0.85, size: 1.05, hollow: false }, idle: { alpha: 0.6, size: 1, hollow: true }, dormant: { alpha: 0.38, size: 0.8, hollow: true } };

export function NetworkMap({ all, shown, selected, onSelect, onSector }: { all: V[]; shown: V[]; selected?: string | undefined; onSelect: (id: string) => void; onSector: (key: string) => void }) {
  const [wrap, width] = useWidth<HTMLDivElement>(), canvas = useRef<HTMLCanvasElement>(null), theme = useTheme();
  const { sectors, dots, t0, t1 } = useMemo(() => layout(all), [all]);
  const on = useMemo(() => new Set(shown.map((v) => v.id)), [shown]);
  const [grow, setGrow] = useState(1), [hover, setHover] = useState<Dot | null>(null), [run, setRun] = useState(0);
  const size = Math.min(width, 680), R = size / 2;
  const pos = (d: Dot) => { const r = (INNER + d.t * (OUTER - INNER)) * R; return [R + Math.cos(d.a) * r, R + Math.sin(d.a) * r] as const; };

  useEffect(() => {
    if (!run) return;
    let raf = 0; const start = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - start) / 6000); setGrow(k); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [run]);

  useEffect(() => {
    const c = canvas.current, g = c?.getContext("2d"); if (!c || !g || !size) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = size * dpr; c.height = size * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, size, size);
    const css = getComputedStyle(c), ink = css.getPropertyValue("--ink").trim(), soft = css.getPropertyValue("--ink3").trim(), line = css.getPropertyValue("--line2").trim(), accent = css.getPropertyValue("--nx-accent").trim();
    g.lineWidth = 1; g.strokeStyle = line; g.fillStyle = soft; g.font = "11px inherit".replace("inherit", css.fontFamily); g.textAlign = "center"; g.textBaseline = "middle";
    for (let y = new Date(t0).getUTCFullYear() + 1; Date.UTC(y, 0) < t1; y++) {
      const r = (INNER + ((Date.UTC(y, 0) - t0) / (t1 - t0)) * (OUTER - INNER)) * R;
      g.beginPath(); g.arc(R, R, r, 0, TAU); g.stroke();
      const s = g.measureText(String(y)).width; g.save(); g.globalCompositeOperation = "destination-out"; g.fillRect(R - s / 2 - 4, R - r - 7, s + 8, 14); g.restore(); g.fillText(String(y), R, R - r);
    }
    for (const s of sectors) { g.beginPath(); g.lineWidth = 3; g.strokeStyle = line; g.arc(R, R, R * 0.945, s.from, s.to); g.stroke(); }
    const base = Math.max(1.5, R / 145);
    const draw = (d: Dot, dim: boolean) => {
      if (d.t > grow) return;
      const [x, y] = pos(d), t = TONE[d.v.status]; g.globalAlpha = dim ? 0.13 : t.alpha; g.beginPath(); g.arc(x, y, dim ? base * 0.7 : base * t.size, 0, TAU);
      if (t.hollow && !dim) { g.strokeStyle = ink; g.lineWidth = 1; g.stroke(); } else { g.fillStyle = dim ? soft : accent; g.fill(); }
    };
    for (const d of dots) if (!on.has(d.v.id)) draw(d, true);
    for (const d of dots) if (on.has(d.v.id)) draw(d, false);
    g.globalAlpha = 1;
    const mark = dots.find((d) => d.v.id === selected);
    for (const d of [mark, hover]) if (d) { const [x, y] = pos(d); g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, base + 5, 0, TAU); g.stroke(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pos only depends on R
  }, [size, dots, sectors, on, grow, hover, selected, theme, t0, t1]);

  const near = (e: { clientX: number; clientY: number }, reach: number) => {
    const b = canvas.current?.getBoundingClientRect(); if (!b) return null;
    const x = e.clientX - b.left, y = e.clientY - b.top; let best: Dot | null = null, far = reach * reach;
    for (const d of dots) { if (!on.has(d.v.id)) continue; const [dx, dy] = pos(d), q = (dx - x) ** 2 + (dy - y) ** 2; if (q < far) { far = q; best = d; } }
    return best;
  };
  const sectorAt = (e: { clientX: number; clientY: number }) => {
    const b = canvas.current?.getBoundingClientRect(); if (!b) return null;
    const x = e.clientX - b.left - R, y = e.clientY - b.top - R, r = Math.hypot(x, y); if (r < R * 0.92 || r > R) return null;
    let a = Math.atan2(y, x); if (a < -Math.PI / 2) a += TAU;
    return sectors.find((s) => a >= s.from && a <= s.to) ?? null;
  };
  const [hx, hy] = hover ? pos(hover) : [0, 0];
  const playing = grow < 1, month = new Date(t0 + (t1 - t0) * grow).toISOString().slice(0, 7);
  return <div className="nx-map" ref={wrap}>
    <div className="nx-field" style={{ width: size || "100%", height: size || 320 }}>
      <canvas ref={canvas} style={{ width: size, height: size, cursor: hover ? "pointer" : "default" }} role="img"
        aria-label={`Map of ${num(all.length)} validator licences, ${num(shown.length)} matching the filters. The sponsor list and the Validators view hold the same records.`}
        onPointerMove={(e) => { if (e.pointerType === "mouse") setHover(near(e, 11)); }} onPointerLeave={() => setHover(null)}
        onClick={(e) => { const d = near(e, 16); if (d) return onSelect(d.v.id); const s = sectorAt(e); if (s) onSector(s.key); }} />
      <div className="nx-core"><b>{num(playing ? dots.filter((d) => d.t <= grow && on.has(d.v.id)).length : shown.length)}</b><span>{playing ? monthLabel(month) : shown.length === all.length ? "licences" : `of ${num(all.length)}`}</span></div>
      {hover && <div className="nx-tip" style={{ left: hx, top: hy + 14, bottom: "auto", transform: `translateX(-${Math.round((hx / size) * 100)}%)` }}><b>{hover.v.name}</b><span>{hover.v.self ? "Self-sponsored" : `Sponsor ${pretty(hover.v.sponsor)}`}</span><span>Licence dated {dayLabel(hover.v.created)}</span><span>Seen: {STATUS_SHORT[hover.v.status].toLowerCase()}</span></div>}
    </div>
    <div className="nx-legend">
      <span><i className="d live" />Active in the last day</span><span><i className="d idle" />Last 30 days</span><span><i className="d quiet" />Quiet</span>
      <button type="button" className="nx-text" disabled={playing} onClick={() => { setGrow(0); setRun((n) => n + 1); }}>Replay growth</button>
    </div>
  </div>;
}
