import { useCallback, useEffect, useRef, useState } from "react";
import { refreshCipIndex, requestCipIndex } from './cip-feed-request';

export type CipIdx = {
  generated: string;
  series: { d: string; v: number }[];
  currentLevel: number;
  liveError: boolean;
  lastRebalance?: string;
  /** Set once the index has restarted at 1,000: when the first close of the new run was stored. */
  restartedAt?: string | null;
  nextRebalance?: string;
  constituents?: { symbol: string; units?: number; price?: number | null; change24h?: number | null; [k: string]: unknown }[];
};
export type Pt = { t: number; v: number };

const CACHE_KEY = "cip-index-feed-v1";
const MAX_TICKS = 3000;
const DAY_MS = 86400_000;

type CacheShape = { level: number; generated: string; ticks: Pt[]; payload?: CipIdx };

/** Last seen level + intraday readings + full payload, kept in localStorage so every live-price surface paints instantly on revisit. */
export function readCipFeedCache(): CacheShape | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as CacheShape;
    if (!Number.isFinite(j?.level) || !Array.isArray(j?.ticks)) return null;
    // An archived close is never painted on entry by any price surface.
    if (j.payload?.liveError) return null;
    const cutoff = Date.now() - DAY_MS;
    return { ...j, level: j.level, generated: String(j.generated ?? ""), ticks: j.ticks.filter((p) => Number.isFinite(p?.t) && Number.isFinite(p?.v) && p.t >= cutoff) };
  } catch { return null; }
}

function writeCache(level: number, generated: string, ticks: Pt[], payload?: CipIdx) {
  try { window.localStorage.setItem(CACHE_KEY, JSON.stringify({ level, generated, ticks: ticks.slice(-MAX_TICKS), payload })); } catch { /* storage full/blocked — live path still works */ }
}

const hasWindow = typeof window !== "undefined";
const cached = hasWindow ? readCipFeedCache() : null;

/** Seed state: cached payload if we have one, otherwise nothing — the first real reply lands within a beat. */
const seedIdx: CipIdx | null = cached?.payload?.liveError
  ? null
  : cached?.payload
  ? { ...cached.payload, currentLevel: cached.level, generated: cached.generated }
  : cached
    ? { generated: cached.generated, series: [], currentLevel: cached.level, liveError: false }
    : null;
const seedTicks: Pt[] = cached?.ticks ?? [];
// A cached live level under 6 hours old outranks an archived first reply on entry.
const cachedLiveAt = cached && !cached.payload?.liveError ? Date.parse(cached.generated) || 0 : 0;
const seedLiveAt = Date.now() - cachedLiveAt < 6 * 3600_000 ? cachedLiveAt : 0;

// Kick off both fetches at module load, before React mounts, so the first real
// reading arrives as early as possible. Results are picked up by the effect below.
let bootCompare: Promise<any> | null = null;
let bootIndex: Promise<any> | null = null;
if (hasWindow) {
  bootCompare = fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  bootIndex = requestCipIndex().catch(() => null);
}

/** Shared live index feed: paints the cached level instantly, seeds intraday observed readings, then polls the real level every 15s. */
export function useCipIndexFeed() {
  const [idx, setIdx] = useState<CipIdx | null>(seedIdx);
  const [ticks, setTicks] = useState<Pt[]>(seedTicks);
  const [refreshing, setRefreshing] = useState(false);
  const applyRef = useRef<(j: CipIdx | null) => void>(() => {});
  const lastLiveAt = useRef(seedLiveAt);
  useEffect(() => {
    let alive = true;
    const applyTicks = (j: any) => {
      if (!alive || !j?.ticks) return;
      const start = Date.now() - DAY_MS;
      setTicks((cur) => [...j.ticks.map((x: any) => ({ t: Date.parse(x.ts), v: Number(x.level) })).filter((p: Pt) => p.t >= start && Number.isFinite(p.v)), ...cur].sort((a, b) => a.t - b.t));
    };
    const applyIdx = (j: CipIdx | null) => {
      if (!alive || !j || !Number.isFinite(j.currentLevel)) return;
      // A provider miss returns the archived close; once this page has seen a live
      // level in the last 10 minutes, keep it rather than jumping back to the old close.
      if (j.liveError && Date.now() - lastLiveAt.current < 6 * 3600_000) return;
      if (!j.liveError) lastLiveAt.current = Date.now();
      setIdx(j);
      // Archived quotes are useful prices, but are not new intraday observations.
      if (j.liveError) {
        // Never cache an archived close: the next visit would paint the old level on entry.
        return;
      }
      setTicks((cur) => {
        const run = Date.parse(j.restartedAt ?? "") || 0;
        const next = [...cur.filter((p) => p.t >= run), { t: Math.max(Date.now(), (cur.at(-1)?.t ?? 0) + 1), v: j.currentLevel }].slice(-MAX_TICKS);
        writeCache(j.currentLevel, j.generated, next, j);
        return next;
      });
    };
    if (bootCompare) { const p = bootCompare; bootCompare = null; p.then(applyTicks); }
    else fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).then(applyTicks).catch(() => {});
    const load = () => requestCipIndex().then(applyIdx).catch(() => {});
    if (bootIndex) { const p = bootIndex; bootIndex = null; p.then(applyIdx); } else load();
    applyRef.current = applyIdx;
    const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { applyRef.current(await refreshCipIndex()); } catch { /* keep current level */ } finally { setRefreshing(false); }
  }, []);
  return { idx, ticks, refresh, refreshing };
}
