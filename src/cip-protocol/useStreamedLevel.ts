import { useEffect, useRef, useState } from "react";

type C = { symbol: string; units?: number; price?: number | null };

/**
 * Tick-by-tick index level between server refreshes: each held unit is re-marked by
 * the relative move of its public exchange trade stream since the last server price,
 * so the level stays anchored to the server snapshot and only real trades move it.
 */
export function useStreamedLevel(constituents: C[] | undefined, serverLevel: number | null) {
  const [level, setLevel] = useState<number | null>(null);
  const live = useRef(new Map<string, number>());
  const anchor = useRef(new Map<string, number>());
  const cs = useRef<C[]>([]);
  const key = (constituents ?? []).filter((c) => (c.units ?? 0) > 0).map((c) => c.symbol).sort().join(",");

  // New server snapshot: re-anchor every stream to the price the server just used.
  useEffect(() => {
    cs.current = constituents ?? [];
    anchor.current = new Map(live.current);
    setLevel(serverLevel);
  }, [constituents, serverLevel]);

  useEffect(() => {
    if (!key) return;
    const syms = key.split(",").filter((s) => s !== "USDC" && s !== "USDT");
    const streams = syms.map((s) => `${s.toLowerCase()}usdt@miniTicker`).join("/");
    let ws: WebSocket | null = null, timer: ReturnType<typeof setInterval> | null = null, closed = false;
    const recompute = () => {
      let total = 0, moved = false;
      for (const c of cs.current) {
        const u = c.units ?? 0, p = c.price ?? 0;
        if (!u || !p) continue;
        const a = anchor.current.get(c.symbol), l = live.current.get(c.symbol);
        const r = a && l ? l / a : 1;
        if (r !== 1) moved = true;
        total += u * p * r;
      }
      if (moved && total > 0) setLevel(total);
    };
    try {
      ws = new WebSocket(`wss://data-stream.binance.vision/stream?streams=${streams}`);
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data).data; const sym = String(d.s).replace(/USDT$/, "");
          const px = Number(d.c); if (!Number.isFinite(px)) return;
          if (!anchor.current.has(sym)) anchor.current.set(sym, px);
          live.current.set(sym, px);
        } catch { /* ignore */ }
      };
      timer = setInterval(recompute, 1000);
    } catch { /* stream unavailable: server polling still updates */ }
    return () => { closed = true; void closed; ws?.close(); if (timer) clearInterval(timer); };
  }, [key]);

  return level;
}
