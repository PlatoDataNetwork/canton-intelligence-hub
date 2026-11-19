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

/** Shared live index feed: seeds intraday observed readings, then polls the real level every 15s. */
export function useCipIndexFeed() {
  const [idx, setIdx] = useState<CipIdx | null>(null);
  const [ticks, setTicks] = useState<Pt[]>([]);
  useEffect(() => {
    let alive = true;
    // Intraday seed: observed minute readings of the same 26-member basket (Extended Play).
    fetch("/api/public/cip-compare").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!alive || !j?.ticks) return;
      const start = Date.now() - 86400_000;
      setTicks((cur) => [...j.ticks.map((x: any) => ({ t: Date.parse(x.ts), v: Number(x.extended) })).filter((p: Pt) => p.t >= start && Number.isFinite(p.v)), ...cur].sort((a, b) => a.t - b.t));
    }).catch(() => {});
    const load = () => fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: CipIdx | null) => {
      if (!alive || !j || j.liveError || !Number.isFinite(j.currentLevel)) return;
      setIdx(j);
      setTicks((cur) => [...cur, { t: Math.max(Date.now(), (cur.at(-1)?.t ?? 0) + 1), v: j.currentLevel }].slice(-3000));
    }).catch(() => {});
    load(); const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return { idx, ticks };
}
