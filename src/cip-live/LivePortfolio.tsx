// @ts-nocheck
import { useEffect, useState } from "react";
import { mark } from "./portfolio-math";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";

const f = (n, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const p = (n) => `$${f(n, n < 1 ? 4 : 2)}`;

export default function LivePortfolio({ data: given, updated: givenAt }: { data?: any; updated?: any } = {}) {
  const [own, setOwn] = useState(null); const [ownAt, setOwnAt] = useState(null);
  useEffect(() => {
    if (given !== undefined) return;
    let alive = true;
    const load = () => fetch("/api/public/canton-index", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (alive && j?.constituents) { setOwn(j); setOwnAt(new Date()); } }).catch(() => {});
    load(); const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, [given]);
  const data = given !== undefined ? given : own, updated = given !== undefined ? givenAt : ownAt;
  const [pf, setPf] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { fetch("/api/public/cip-portfolio").then((r) => (r.ok ? r.json() : Promise.reject())).then(setPf).catch(() => setErr(true)); }, []);
  if (err) return null;
  if (!pf || !data) return <Card className="border-border/60"><CardContent className="p-6 text-sm text-muted-foreground">Loading live $1M portfolio…</CardContent></Card>;
  const prices = Object.fromEntries(data.constituents.map((c) => [c.id, c.price]));
  const names = Object.fromEntries(data.constituents.map((c) => [c.id, c.name]));
  const { rows, value } = mark(pf.holdings, prices);
  const cap = Number(pf.initial_capital), ret = (value / cap - 1) * 100, pnl = value - cap;
  const ccNow = prices["canton-network"] || Number(pf.cc_price);
  const ccStart = cap / Number(pf.cc_price), ccEq = value / ccNow;
  const day = Math.floor((Date.now() - Date.parse(pf.start_date + "T00:00:00Z")) / 86400000) + 1;
  const tone = (n) => (n >= 0 ? "text-emerald-500" : "text-red-500");
  return (
    <Card className="border-border/60"><CardContent className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Live run · $1M deployed at the CIP formula</div>
        <Badge variant="outline" className="text-[10px]">Day {day} · started {pf.start_date} · prices every 30s</Badge>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-4">
        <div><div className="text-[11px] text-muted-foreground">Portfolio value</div><div className="text-2xl font-bold tabular-nums">${f(value)}</div></div>
        <div><div className="text-[11px] text-muted-foreground">P&L since start</div><div className={`text-2xl font-bold tabular-nums ${tone(pnl)}`}>{pnl >= 0 ? "+" : "−"}${f(Math.abs(pnl))} ({ret >= 0 ? "+" : ""}{f(ret)}%)</div></div>
        <div><div className="text-[11px] text-muted-foreground">Value in CC</div><div className="text-2xl font-bold tabular-nums">{f(ccEq, 0)} CC</div><div className="text-[10px] text-muted-foreground">started with {f(ccStart, 0)} CC</div></div>
        <div><div className="text-[11px] text-muted-foreground">vs holding only CC</div><div className={`text-2xl font-bold tabular-nums ${tone(ccEq - ccStart)}`}>{ccEq >= ccStart ? "+" : ""}{f((ccEq / ccStart - 1) * 100)}%</div></div>
      </div>
      <div className="mt-5 overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="border-b border-border text-[11px] font-medium uppercase tracking-wider text-muted-foreground"><th className="p-2 text-left! font-medium">Token</th><th className="hidden p-2 text-left! font-medium sm:table-cell">Name</th><th className="p-2 text-right! font-medium">Units</th><th className="p-2 text-right! font-medium">Entry</th><th className="p-2 text-right! font-medium">Live</th><th className="p-2 text-right! font-medium">Value</th><th className="p-2 text-right! font-medium">Weight</th><th className="p-2 text-right! font-medium">Return</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-b border-border/50 last:border-0 tabular-nums">
          <td className="p-2 font-semibold notranslate">{r.symbol}</td><td className="hidden p-2 text-muted-foreground sm:table-cell">{names[r.id] ?? "—"}</td><td className="p-2 text-right">{f(r.units, r.units < 10 ? 4 : 0)}</td><td className="p-2 text-right">{p(r.entryPrice)}</td><td className="p-2 text-right">{p(r.price)}{r.stale ? " *" : ""}</td><td className="p-2 text-right">${f(r.value)}</td><td className="p-2 text-right">{f(r.weight * 100, 1)}%</td><td className={`p-2 text-right ${tone(r.price - r.entryPrice)}`}>{f((r.price / r.entryPrice - 1) * 100)}%</td></tr>)}</tbody>
      </table></div>
      <p className="mt-3 text-[11px] text-muted-foreground">Modeled portfolio, not real holdings or custody: $1M split 50% Canton Coin and 50% equally across the day-1 basket, units fixed at day-1 entry prices and marked to live market prices{updated ? ` (last price ${updated.toLocaleTimeString()})` : ""}. * = live quote missing, entry price used.</p>
    </CardContent></Card>
  );
}
