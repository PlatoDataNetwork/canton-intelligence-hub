import { useEffect, useState } from "react";

export type CipIdx = {
  generated: string;
  series: { d: string; v: number }[];
  currentLevel: number;
  liveError: boolean;
  lastRebalance?: string;
  nextRebalance?: string;
  constituents?: { symbol: string; units?: number; price?: number | null }[];
};
export type Pt = { t: number; v: number };

const CACHE_KEY = "cip-index-feed-v1";
const MAX_TICKS = 3000;
const DAY_MS = 86400_000;

type CacheShape = { level: number; generated: string; ticks: Pt[] };

/** Last seen level + intraday readings, kept in localStorage so revisits paint instantly. */
function readCache(): CacheShape | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as CacheShape;
    if (!Number.isFinite(j?.level) || !Array.isArray(j?.ticks)) return null;
    const cutoff = Date.now() - DAY_MS;
    return { level: j.level, generated: String(j.generated ?? ""), ticks: j.ticks.filter((p) => Number.isFinite(p?.t) && Number.isFinite(p?.v) && p.t >= cutoff) };
  } catch { return null; }
}

function writeCache(level: number, generated: string, ticks: Pt[]) {
  try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ level, generated, ticks: ticks.slice(-MAX_TICKS) })); } catch { /* storage full/blocked — live path still works */ }
}

const hasWindow = typeof window !== "undefined";
const cached = hasWindow ? readCache() : null;

/** Seed state: cached level if we have one, otherwise the inception base so a number always paints. */
const seedIdx: CipIdx | null = cached
  ? { generated: cached.generated, series: [], currentLevel: cached.level, liveError: false }
  : null;
const seedTicks: Pt[] = cached?.ticks ?? [];

// Kick off both fetches at module load, before React mounts, so the first real
// reading arrives as early as possible. Results are picked up by the effect below.
let bootCompare: Promise<any> | null = null;
let bootIndex: Promise<any> | null = null;
if (hasWindow) {
  bootCompare = fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  bootIndex = fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

/** Shared live index feed: paints the cached level instantly, seeds intraday observed readings, then polls the real level every 15s. */
export function useCipIndexFeed() {
  const [idx, setIdx] = useState<CipIdx | null>(seedIdx);
  const [ticks, setTicks] = useState<Pt[]>(seedTicks);
  useEffect(() => {
    let alive = true;
    const applyTicks = (j: any) => {
      if (!alive || !j?.ticks) return;
      const start = Date.now() - DAY_MS;
      setTicks((cur) => [...j.ticks.map((x: any) => ({ t: Date.parse(x.ts), v: Number(x.extended) })).filter((p: Pt) => p.t >= start && Number.isFinite(p.v)), ...cur].sort((a, b) => a.t - b.t));
    };
    const applyIdx = (j: CipIdx | null) => {
      if (!alive || !j || j.liveError || !Number.isFinite(j.currentLevel)) return;
      setIdx(j);
      setTicks((cur) => {
        const next = [...cur, { t: Math.max(Date.now(), (cur.at(-1)?.t ?? 0) + 1), v: j.currentLevel }].slice(-MAX_TICKS);
        writeCache(j.currentLevel, j.generated, next);
        return next;
      });
    };
    if (bootCompare) { const p = bootCompare; bootCompare = null; p.then(applyTicks); }
    else fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).then(applyTicks).catch(() => {});
    const load = () => fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then(applyIdx).catch(() => {});
    if (bootIndex) { const p = bootIndex; bootIndex = null; p.then(applyIdx); } else load();
    const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return { idx, ticks };
}
