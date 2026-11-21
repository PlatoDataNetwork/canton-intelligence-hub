import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CANDIDATES } from "@/research/cip-basket";
import { readCipFeedCache } from "./useCipIndexFeed";
import { requestCipIndex } from './cip-feed-request';

const ID_BY_SYMBOL = new Map(CANDIDATES.map((c) => [c.symbol, c.id]));

const UP = "#22c55e", DOWN = "#ef4444";
type C = { symbol: string; price?: number | null; change24h?: number | null; units?: number };
type Row = C & { dir: "up" | "down" | null; key: number };
const fp = (p: number) => p >= 1000 ? p.toLocaleString("en-US", { maximumFractionDigits: 0 }) : p >= 1 ? p.toFixed(2) : p.toPrecision(4);

/* Scrolling live price tape of the CIPX basket; flashes green/red on each 15s price change. */
export default function TickerTape() {
  // Seed from the cached feed so the tape paints instantly on revisit.
  const [rows, setRows] = useState<Row[]>(() => {
    if (typeof window === "undefined") return [];
    const p = readCipFeedCache()?.payload?.constituents ?? [];
    return p.filter((c: C) => (c.units ?? 0) > 0 && (c.price ?? 0) > 0).map((c: C) => ({ ...c, dir: null, key: 0 }));
  });
  const [level, setLevel] = useState<{ v: number; dir: "up" | "down" | null } | null>(() => {
    if (typeof window === "undefined") return null;
    const c = readCipFeedCache();
    return c ? { v: c.level, dir: null } : null;
  });
  const prev = useRef<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    const load = () => requestCipIndex().then((j) => {
      if (!alive || !j?.constituents) return;
      const out: Row[] = j.constituents.filter((c: C) => (c.units ?? 0) > 0 && (c.price ?? 0) > 0).map((c: C) => {
        const old = prev.current[c.symbol]; const p = c.price as number;
        prev.current[c.symbol] = p;
        return { ...c, dir: old == null || old === p ? null : p > old ? "up" : "down", key: Date.now() };
      });
      setRows(out);
      if (Number.isFinite(j.currentLevel)) setLevel((l) => ({ v: j.currentLevel, dir: !l || l.v === j.currentLevel ? null : j.currentLevel > l.v ? "up" : "down" }));
    }).catch(() => {});
    load(); const t = setInterval(load, 5_000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  if (!rows.length) return <div className="h-9 border-b border-border bg-card" />;
  const item = (r: Row, i: number) => {
    const c = r.change24h ?? 0;
    const id = ID_BY_SYMBOL.get(r.symbol);
    const body = <>
      <span className="font-semibold">{r.symbol}</span>
      <span key={r.key} className={`tabular-nums ${r.dir ? (r.dir === "up" ? "cip-tick-up" : "cip-tick-down") : ""}`}>${fp(r.price as number)}</span>
      <span className="tabular-nums" style={{ color: c >= 0 ? UP : DOWN }}>{c >= 0 ? "▲" : "▼"} {Math.abs(c).toFixed(2)}%</span>
    </>;
    const cls = "inline-flex shrink-0 items-center gap-1.5 px-4 text-xs text-foreground no-underline";
    return id
      ? <Link key={`${r.symbol}-${i}`} to="/app/asset/$id" params={{ id }} className={cls} title={`${r.symbol} individual pricing`}>{body}</Link>
      : <span key={`${r.symbol}-${i}`} className={cls}>{body}</span>;
  };
  return <div className="flex h-9 items-center overflow-hidden border-b border-border bg-card">
    <style>{`@keyframes cipTape{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes cipUp{0%{background:${UP}55;color:${UP}}100%{background:transparent}}
@keyframes cipDown{0%{background:${DOWN}55;color:${DOWN}}100%{background:transparent}}
.cip-tick-up{animation:cipUp 1.6s ease-out;border-radius:3px;padding:0 2px}.cip-tick-down{animation:cipDown 1.6s ease-out;border-radius:3px;padding:0 2px}
.cip-tape{animation:cipTape ${Math.max(40, rows.length * 4)}s linear infinite}.cip-tape:hover{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){.cip-tape{animation:none}}`}</style>
    {level && <span className="z-10 flex h-full shrink-0 items-center gap-1.5 border-r border-border bg-card px-3 text-xs font-bold"><span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: UP }} />CIPX <span key={level.v} className={`tabular-nums ${level.dir === "up" ? "cip-tick-up" : level.dir === "down" ? "cip-tick-down" : ""}`}>{level.v.toFixed(2)}</span></span>}
    <div className="min-w-0 flex-1 overflow-hidden"><div className="cip-tape flex w-max">{[...rows, ...rows].map(item)}</div></div>
  </div>;
}
