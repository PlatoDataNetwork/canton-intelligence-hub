/* eslint-disable @typescript-eslint/no-explicit-any */
import { withBuild } from "@/components/dashboard/LegacyMount";
/* CIP presentation model. Summary derivations are verbatim ports of public/canton/canton-index.js; the NAV
   model and comparison series come from the unchanged engines (cip-nav.js, cip-chart.js) loaded at runtime. */
export const cipApi = () => (typeof location !== "undefined" && /(^|\.)w3ai\.io$/.test(location.hostname) ? "https://canton-ecosystem-compass.lovable.app" : "") + "/api/public/canton-index";
export const money = (v: any) => v == null ? "—" : "$" + (v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : v >= 1 ? v.toFixed(2) : v.toPrecision(4));
export const pctText = (v: any) => v == null || !isFinite(v) ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
export const RANGES: [string, string][] = [["7", "7D"], ["30", "30D"], ["90", "90D"], ["2000", "All"]];
export const DEFAULT_SELECTED = ["cip", "cip-token", "canton-network"];

export function cipSummary(d: any) {
  const included = d.constituents.filter((c: any) => c.target > 0), excluded = d.constituents.filter((c: any) => !c.target);
  const base = d.series[0]?.v, totalReturn = base && d.currentLevel != null ? (d.currentLevel / base - 1) * 100 : null;
  let peak: number | null = null, runningPeak = 0, drawdown: number | null = null;
  d.series.forEach((r: any) => { runningPeak = Math.max(runningPeak, r.v); peak = runningPeak; drawdown = Math.min(drawdown ?? 0, (r.v / runningPeak - 1) * 100); });
  const resetValue = d.series.at(-1)?.v;
  const flows = included.filter((c: any) => c.price != null && resetValue != null).map((c: any) => ({ ...c, points: c.units * c.price - resetValue * c.target }));
  const flowMax = Math.max(...flows.map((c: any) => Math.abs(c.points)), .001);
  return {
    included, excluded, base, totalReturn, peak: peak as number | null, drawdown: drawdown as number | null, flows, flowMax,
    level: d.currentLevel == null ? "—" : d.currentLevel.toFixed(2),
    ecosystem: included.length ? (included.length - 1) + " assets · 50%" : "Awaiting quotes",
    perAsset: included.length > 1 ? (50 / (included.length - 1)).toFixed(4) : "—", others: Math.max(0, included.length - 1),
    next: String(d.nextRebalance || "").slice(0, 16).replace("T", " "),
    prints: d.series.map((r: any, i: number) => ({ d: r.d, v: r.v.toFixed(2), ch: i ? (r.v / d.series[i - 1].v - 1) * 100 : null })).reverse(),
  };
}
export const assetColor = (d: any, id: string) => `var(--cip-asset-${d.constituents.findIndex((x: any) => x.id === id)})`;

/** Loads the unchanged legacy engines once (shared with the legacy host if it already loaded them). */
let engines: Promise<{ CipChart: any; CipNav: any }> | null = null;
export function cipEngines() {
  const w = window as any;
  const add = (src: string) => new Promise<void>((res, rej) => { const s = document.createElement("script"); s.src = withBuild(src); s.async = true; s.onload = () => res(); s.onerror = () => rej(new Error("Index model could not be loaded")); document.head.appendChild(s); });
  return engines ||= (async () => { if (!w.CipChart) await add("/canton/cip-chart.js?v=2"); if (!w.CipNav) await add("/canton/cip-nav.js?v=2"); return { CipChart: w.CipChart, CipNav: w.CipNav }; })().catch((e) => { engines = null; throw e; });
}

/** Presentation-only merge of engine series into chart rows keyed by timestamp. */
export function chartRows(series: any[]) {
  const by = new Map<number, any>();
  series.forEach((r) => r.points.forEach((p: any) => { const row = by.get(p.t) || { t: p.t }; row[r.id] = p.v; row[r.id + "__p"] = p.p; by.set(p.t, row); }));
  return [...by.values()].sort((a, b) => a.t - b.t);
}
