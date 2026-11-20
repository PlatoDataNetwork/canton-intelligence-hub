// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { readCipFeedCache } from "@/cip-protocol/useCipIndexFeed";
import { requestCipIndex } from '@/cip-protocol/cip-feed-request';
import { Link } from "@tanstack/react-router";
import { constituentPrice, constituentRanks } from "@/cip-protocol/constituent-ranking";
import { mark } from "./portfolio-math";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";

const f = (n, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const mc = (n) => (!n ? "—" : n >= 1e9 ? `$${f(n / 1e9)}B` : n >= 1e6 ? `$${f(n / 1e6)}M` : `$${f(n / 1e3, 0)}K`);
const p = (n) => `$${f(n, n < 1 ? 4 : 2)}`;

export default function LivePortfolio({ data: given, updated: givenAt, constituentView = false }: { data?: any; updated?: any; constituentView?: boolean } = {}) {
  // Seed from the cached feed so the table paints instantly on revisit.
  const [own, setOwn] = useState(() => (given !== undefined || typeof window === "undefined" ? null : readCipFeedCache()?.payload ?? null)); const [ownAt, setOwnAt] = useState(null);
  useEffect(() => {
    if (given !== undefined) return;
    let alive = true;
    const load = () => requestCipIndex().then((j) => { if (alive && j?.constituents) { setOwn(j); setOwnAt(new Date(j.generated)); } }).catch(() => {});
    load(); const t = setInterval(load, 10_000);
    return () => { alive = false; clearInterval(t); };
  }, [given]);
  const data = given !== undefined ? given : own, updated = given !== undefined ? givenAt : ownAt;
  const [pf, setPf] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { fetch("/api/public/cip-portfolio").then((r) => (r.ok ? r.json() : Promise.reject())).then(setPf).catch(() => setErr(true)); }, []);
  const prev = useRef({}); const [dir, setDir] = useState({});
  useEffect(() => {
    if (!data?.constituents) return;
    const d = {};
    for (const c of data.constituents) { const o = prev.current[c.id]; if (o != null && c.price != null && c.price !== o) d[c.id] = c.price > o ? "up" : "down"; prev.current[c.id] = c.price; }
    setDir(d); const t = setTimeout(() => setDir({}), 1200); return () => clearTimeout(t);
  }, [data]);
  if (err) return null;
  if (!pf || !data) return <Card className="border-border/60"><CardContent className="p-6 text-sm text-muted-foreground">Loading live $1M portfolio…</CardContent></Card>;
  const prices = Object.fromEntries(data.constituents.map((c) => [c.id, c.price]));
  const names = Object.fromEntries(data.constituents.map((c) => [c.id, c.name]));
  const ranks = constituentRanks(data.constituents);
  const volumes = Object.fromEntries(data.constituents.map((c) => [c.id, c.volume]));
  const caps = Object.fromEntries(data.constituents.map((c) => [c.id, c.marketCap]));
  const { rows, value } = mark(pf.holdings, prices);
  const cap = Number(pf.initial_capital), ret = (value / cap - 1) * 100, pnl = value - cap;
  const ccNow = prices["canton-network"] || Number(pf.cc_price);
  const ccStart = cap / Number(pf.cc_price), ccEq = value / ccNow;
  const day = Math.floor((Date.now() - Date.parse(pf.start_date + "T00:00:00Z")) / 86400000) + 1;
  const tone = (n) => (n >= 0 ? "text-emerald-500" : "text-red-500");
  return (
    <Card className="border-border/60"><CardContent className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Live run · $1M deployed at the CIPX formula</div>
        <Badge variant="outline" className="text-[10px]">Day {day} · started {pf.start_date} · {data.liveError ? 'last stored prices' : 'prices every 10s'}</Badge>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <div><div className="text-[11px] text-muted-foreground">Portfolio value</div><div className="text-2xl font-bold tabular-nums">${f(value)}</div></div>
        <div><div className="text-[11px] text-muted-foreground">P&L since start</div><div className={`text-2xl font-bold tabular-nums ${tone(pnl)}`}>{pnl >= 0 ? "+" : "−"}${f(Math.abs(pnl))} ({ret >= 0 ? "+" : ""}{f(ret)}%)</div></div>
        <div><div className="text-[11px] text-muted-foreground">Value in CC</div><div className="text-2xl font-bold tabular-nums">{f(ccEq, 0)} CC</div><div className="text-[10px] text-muted-foreground">started with {f(ccStart, 0)} CC</div></div>
        <div><div className="text-[11px] text-muted-foreground">vs holding only CC</div><div className={`text-2xl font-bold tabular-nums ${tone(ccEq - ccStart)}`}>{ccEq >= ccStart ? "+" : ""}{f((ccEq / ccStart - 1) * 100)}%</div></div>
      </div>
      <div className="mt-5 overflow-x-auto"><table className={`w-full text-sm ${constituentView ? "min-w-[760px]" : ""}`}>
        {constituentView ? <>
          <thead><tr className="border-b border-border text-[11px] uppercase text-muted-foreground">{["Name", "Symbol", "Market Cap", "CIPX Ranking", "Price", "Volume"].map((label, i) => <th key={label} className={`whitespace-nowrap p-3 font-medium ${i < 2 ? "text-left!" : "text-right!"}`}>{label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-border/50 tabular-nums last:border-0 hover:bg-muted/30">
            <td className="p-3 font-medium"><Link to="/app/asset/$id" params={{ id: r.id }} className="hover:text-primary hover:underline">{names[r.id] ?? r.symbol}</Link></td>
            <td className="p-3 font-semibold text-muted-foreground"><Link to="/app/asset/$id" params={{ id: r.id }} className="hover:text-primary">{r.symbol}</Link></td>
            <td className="p-3 text-right">{mc(caps[r.id])}</td><td className="p-3 text-right">{ranks.has(r.id) ? `#${ranks.get(r.id)}` : "—"}</td>
            <td className="p-3 text-right">{constituentPrice(r.price)}{r.stale ? " *" : ""}</td><td className="p-3 text-right">{volumes[r.id] == null ? "—" : mc(volumes[r.id])}</td>
          </tr>)}</tbody>
        </> : <>        <thead><tr className="border-b border-border text-[11px] font-medium uppercase tracking-wider text-muted-foreground"><th className="p-2 text-left! font-medium">Name</th><th className="p-2 text-left! font-medium">Symbol</th><th className="p-2 text-right! font-medium">Price</th><th className="hidden md:table-cell p-2 text-right! font-medium">Market cap</th><th className="hidden sm:table-cell p-2 text-right! font-medium">Units</th><th className="p-2 text-right! font-medium">Entry</th><th className="hidden sm:table-cell p-2 text-right! font-medium">Value</th><th className="p-2 text-right! font-medium">Weight</th><th className="p-2 text-right! font-medium">Return</th><th className="p-2 text-right! font-medium">Weighted return</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-border/50 last:border-0 tabular-nums">
          <td className="p-2 font-medium">{names[r.id] ?? "—"}</td><td className="p-2 font-semibold text-muted-foreground notranslate">{r.symbol}</td><td className={`p-2 text-right tabular-nums transition-colors duration-700 ${dir[r.id] === "up" ? "bg-emerald-500/15 text-emerald-500" : dir[r.id] === "down" ? "bg-red-500/15 text-red-500" : ""}`}>{p(r.price)}{r.stale ? " *" : ""}</td><td className="hidden p-2 text-right tabular-nums md:table-cell">{mc(caps[r.id])}</td><td className="hidden p-2 text-right sm:table-cell">{f(r.units, r.units < 10 ? 4 : 0)}</td><td className="p-2 text-right">{p(r.entryPrice)}</td><td className="hidden p-2 text-right sm:table-cell">${f(r.value)}</td><td className="p-2 text-right">{f(r.weight * 100, 1)}%</td><td className={`p-2 text-right ${tone(r.price - r.entryPrice)}`}>{f((r.price / r.entryPrice - 1) * 100)}%</td><td className={`p-2 text-right font-medium ${tone(r.price - r.entryPrice)}`}>{f(((r.price - r.entryPrice) * r.units / cap) * 100, 3)}%</td></tr>)}</tbody></>}

      </table></div>
      <p className="mt-3 text-[11px] text-muted-foreground">Modeled portfolio, not real holdings or custody: $1M split 50% Canton Coin and 50% equally across the day-1 basket, units fixed at day-1 entry prices and marked to live market prices{updated ? ` (last price ${updated.toLocaleTimeString()})` : ""}. {constituentView ? "CIPX Ranking orders all current held index constituents by market cap, largest first; unavailable caps are unranked. Volume is 24-hour USD turnover." : "Weighted return = that token’s gain or loss as a share of the $1M start, so the column adds up to the portfolio return."} * = live quote missing, entry price used.</p>
    </CardContent></Card>
  );
}
