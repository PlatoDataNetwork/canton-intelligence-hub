// @ts-nocheck — CIPX Index layout converted to Canton Coin + Canton Index constituents.
// Data comes from the same /api/public/canton-index feed as /app/index, so levels,
// weights and eligibility never drift between the two pages.
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Activity, ArrowRight, Info, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import Navbar from "@/sip/components/Navbar";
import ConstituentSentimentBar, { SentimentModeToggle } from "@/sip/components/marketdata/ConstituentSentimentBar";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import LivePortfolio from "@/cip-live/LivePortfolio";
import { readCipFeedCache } from "@/cip-protocol/useCipIndexFeed";
import { requestCipIndex } from '@/cip-protocol/cip-feed-request';

const fmt = (n, d = 2) => (n == null || !isFinite(n) ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
const usd = (n) => (n == null ? "—" : n >= 1e9 ? `$${fmt(n / 1e9)}B` : n >= 1e6 ? `$${fmt(n / 1e6)}M` : n >= 1e3 ? `$${fmt(n / 1e3)}K` : `$${fmt(n)}`);
const supply = (n) => (n == null ? "—" : n >= 1e9 ? `${fmt(n / 1e9)}B` : n >= 1e6 ? `${fmt(n / 1e6)}M` : n >= 1e3 ? `${fmt(n / 1e3)}K` : fmt(n, 0));
const price = (p) => (p == null ? "—" : `$${fmt(p, p < 1 ? 4 : 2)}`);
const score = (incep, d24) => Math.round(50 + (Math.max(-20, Math.min(20, 0.6 * (incep ?? 0) + 0.4 * (d24 ?? 0))) / 20) * 50);
const label = (s) => (s >= 60 ? { label: "Bullish", tone: "bull" } : s <= 40 ? { label: "Bearish", tone: "bear" } : { label: "Neutral", tone: "flat" });
const pct = (n) => `${n >= 0 ? "+" : ""}${fmt(n)}%`;

function ConstituentCard({ c }) {
  const [mode, setMode] = useState("24h");
  const d24 = c.change24h ?? 0, incep = c.changeSinceInception ?? 0;
  return (
    <Card className="overflow-hidden border-border/60">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-foreground notranslate">{c.symbol}</span>
              <span title={`Score = 60% since-inception (${pct(incep)}) + 40% 24H (${pct(d24)}), clamped ±20%, mapped 0–100 = ${score(incep, d24)}`} className="text-muted-foreground"><Info className="h-3 w-3" /></span>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              <div>{c.name}</div>
              <div>{c.id === "canton-network" ? "Canton native · 50% anchor" : `Target ${fmt(c.target * 100, 1)}% · Live ${fmt(c.weight * 100, 1)}%`}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold tabular-nums text-foreground notranslate">{price(c.price)}</div>
            <div className={`text-lg font-semibold tabular-nums ${d24 >= 0 ? "text-emerald-500" : "text-primary"}`}>{pct(d24)}</div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-[11px]">
          <div><div className="text-muted-foreground">Market Cap</div><div className="font-semibold tabular-nums text-foreground">{usd(c.marketCap)}</div></div>
          <div><div className="text-muted-foreground">24hr Volume</div><div className="font-semibold tabular-nums text-foreground">{usd(c.volume)}</div></div>
          <div><div className="text-muted-foreground">FDV</div><div className="font-semibold tabular-nums text-foreground">{usd(c.fdv)}</div></div>
          <div><div className="text-muted-foreground">Total supply</div><div className="font-semibold tabular-nums text-foreground">{supply(c.totalSupply)}</div></div>
        </div>
        <div className="mt-3"><ConstituentSentimentBar changePct24h={d24} inceptionPct={incep} brand="CIP" mode={mode} onModeChange={setMode} hideToggle negativeTone="brand" /></div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <SentimentModeToggle brand="CIP" mode={mode} onChange={setMode} />
          {c.pid ? <a href={`/app/project/${c.pid}?tab=market`} className="inline-flex h-6 items-center gap-1 rounded-md border border-border px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">Market ↗</a> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function Line({ points }) {
  if (points.length < 2) return <div className="py-16 text-center text-sm text-muted-foreground">Not enough history yet.</div>;
  const ys = points.map((p) => p.p), min = Math.min(...ys), max = Math.max(...ys), W = 800, H = 220;
  const path = points.map((p, i) => `${i ? "L" : "M"}${(i / (points.length - 1)) * W},${H - ((p.p - min) / (max - min || 1)) * (H - 10) - 5}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-56 w-full text-primary" preserveAspectRatio="none"><path d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>{points[0].d}</span><span>Low {price(min)} · High {price(max)}</span><span>{points.at(-1).d}</span></div>
    </div>
  );
}

export default function CantonSipIndex() {
  // Seed from the cached feed so the index level paints instantly on revisit.
  const [data, setData] = useState(() => (typeof window === "undefined" ? null : readCipFeedCache()?.payload ?? null));
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try { const j = await requestCipIndex(); if (!j) throw new Error('Prices unavailable'); if (alive) { setData(j); setNow(new Date(j.generated)); setError(j.liveError); } }
      catch { if (alive) setError(true); }
    };
    load(); const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const inBasket = data.constituents.filter((c) => c.target > 0);
    const watch = data.constituents.filter((c) => !c.target);
    const base = data.series[0]?.v ?? 1000, level = data.currentLevel ?? data.series.at(-1)?.v ?? base;
    const change24 = inBasket.reduce((s, c) => s + c.weight * (c.change24h ?? 0), 0);
    const incep = (level / base - 1) * 100;
    const s = score(incep, change24);
    return { inBasket, watch, base, level, change24, incep, s, sent: label(s), inception: data.series[0]?.d };
  }, [data]);

  const cc = data?.constituents.find((c) => c.id === "canton-network");

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <section className="relative overflow-hidden border-b border-border bg-background">
          <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-28 sm:px-6 sm:pb-16 sm:pt-32">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-end">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary"><Activity className="h-3.5 w-3.5" />Canton Index Protocol</div>
                <h1 className="mt-3 text-4xl font-bold leading-tight text-foreground sm:text-5xl">The Index For<br /><span className="whitespace-nowrap text-primary">The Canton Economy.</span></h1>
                <p className="mt-4 max-w-xl text-base text-muted-foreground">
                  CIP anchors 50% in Canton Coin (CC) and splits the other 50% equally across every publicly traded token in the Canton ecosystem that passes the daily liquidity screen — one ticker for the whole Canton token stack.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button asChild size="lg" className="gap-2"><a href="/app/old-index">Classic index view <ArrowRight className="h-4 w-4" /></a></Button>
                  <Button asChild size="lg" variant="outline"><a href="/cipx-index">How CIP works</a></Button>
                </div>
              </div>
              <Card className="border-border/60 bg-card/80 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">CIPX Index · {data?.liveError ? 'last stored prices' : 'live'}</span>
                    {view && <Badge variant="outline" className={`text-[10px] font-semibold ${view.sent.tone === "bull" ? "border-emerald-500/40 text-emerald-500" : view.sent.tone === "bear" ? "border-red-500/40 text-red-500" : "text-muted-foreground"}`}><Sparkles className="mr-1 h-3 w-3" />{view.sent.label} · {view.s} · Composite</Badge>}
                  </div>
                  <div className="mt-3 flex flex-wrap items-baseline gap-3">
                    <span className="text-5xl font-bold tabular-nums text-foreground notranslate">{view ? fmt(view.level) : "—"}</span>
                    {view && <span className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${view.change24 >= 0 ? "text-emerald-500" : "text-red-500"}`}>{view.change24 >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}{pct(view.change24)} <span className="text-[9px] uppercase text-muted-foreground">24H</span></span>}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">{now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })} · {error ? "Live feed unavailable — showing last data" : "One ticker for the entire Canton stack."}</div>
                  {view && (
                    <div className="mt-3 flex items-center justify-between rounded-md border border-border/60 bg-background/40 px-3 py-2">
                      <div className="flex flex-col"><span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Since CIP inception</span><span className="text-[10px] text-muted-foreground">{view.inception} → today · base {fmt(view.base, 0)}</span></div>
                      <div className={`text-sm font-semibold tabular-nums ${view.incep >= 0 ? "text-emerald-500" : "text-red-500"}`}>{fmt(view.level - view.base)} ({pct(view.incep)})</div>
                    </div>
                  )}
                  {cc && (
                    <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                      <div><div className="text-muted-foreground">CC price</div><div className="font-semibold tabular-nums text-foreground">{price(cc.price)}</div></div>
                      <div><div className="text-muted-foreground">CC market cap</div><div className="font-semibold tabular-nums text-foreground">{usd(cc.marketCap)}</div></div>
                      <div><div className="text-muted-foreground">CC 24h</div><div className={`font-semibold tabular-nums ${(cc.change24h ?? 0) >= 0 ? "text-emerald-500" : "text-red-500"}`}>{pct(cc.change24h ?? 0)}</div></div>
                    </div>
                  )}
                  {data?.provisional && <p className="mt-3 text-[10px] text-muted-foreground">Provisional: built from live quotes until daily snapshots are archived. Index levels are modeled, not a traded or issued token.</p>}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6"><LivePortfolio data={data} updated={data ? now : null} /></section>
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="mb-6 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Canton Coin (CC) · price history</div>
          <Card className="border-border/60"><CardContent className="p-5">{data ? <Line points={data.cc} /> : <div className="py-16" data-loading="" />}</CardContent></Card>
          <p className="mt-2 text-[11px] text-muted-foreground">Canton Coin's own published price history — not a reconstruction of past CIP basket performance.</p>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Constituents</div>
              <h2 className="mt-2 text-2xl font-bold text-foreground">{view ? `${view.inBasket.length} tokens in today's basket` : "Loading basket…"}</h2>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{view?.inBasket.map((c) => <ConstituentCard key={c.id} c={c} />)}</div>
        </section>

        {view?.watch.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
            <div className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Watchlist · screened out today</div>
            <Card className="border-border/60"><CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground"><th className="p-3">Token</th><th className="p-3 text-right">Price</th><th className="p-3 text-right">24H</th><th className="p-3 text-right">24h volume</th><th className="p-3">Why excluded</th></tr></thead>
                <tbody>{view.watch.map((c) => (
                  <tr key={c.id} className="border-b border-border/50 last:border-0">
                    <td className="p-3"><span className="font-semibold text-foreground">{c.symbol}</span> <span className="text-muted-foreground">{c.name}</span></td>
                    <td className="p-3 text-right tabular-nums">{price(c.price)}</td>
                    <td className={`p-3 text-right tabular-nums ${(c.change24h ?? 0) >= 0 ? "text-emerald-500" : "text-red-500"}`}>{c.change24h == null ? "—" : pct(c.change24h)}</td>
                    <td className="p-3 text-right tabular-nums">{usd(c.volume)}</td>
                    <td className="p-3 text-muted-foreground">{c.excluded}</td>
                  </tr>))}</tbody>
              </table>
            </CardContent></Card>
          </section>
        )}
      </main>
    </div>
  );
}
