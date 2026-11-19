// @ts-nocheck — imported CIP code, kept close to the source project.
// /oracle — "Oracle" page.
// Builds a unified CIPX Index from live constituent quotes and surfaces
// a probability + sentiment dashboard scored from the dynamic index value.
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Eye,
  Gauge,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import SipSentimentGauge from "@/sip/components/SipSentimentGauge";
import Navbar from "@/sip/components/Navbar";
import TradingViewWidget from "@/sip/components/analyst/TradingViewWidget";
import SaylorIndexProtocolCalculator from "@/sip/components/oracle/SaylorIndexProtocolCalculator";
import { Card, CardContent, CardHeader, CardTitle } from "@/sip/components/ui/card";
import { Progress } from "@/sip/components/ui/progress";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { fetchChart, fetchQuotes, type YahooQuote } from "@/sip/lib/yahoo";
import {
  computeSipIndexFromInception,
  sipIndexSentimentScore,
  sipInceptionReturnPct,
  sipSentimentLabel,
  sipProbabilityModel,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_WEIGHTS,
  SIP_INDEX_Y_SYMBOLS,
  SIP_INDEX_TV_SYMBOLS,
} from "@/sip/lib/sipIndex";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import { useRouteSeoOverride } from "@/sip/hooks/useRouteSeoOverride";

const WEIGHTS = SIP_INDEX_WEIGHTS;

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

const Oracle = () => {
  useRouteSeoOverride({
    title: "CIP Oracle — Probability & Sentiment Dashboard",
    description:
      "The CIP Oracle scores live constituent quotes into a unified Saylor Index value, with probability bands and sentiment gauges for the Bitcoin treasury era.",
  });
  const [quotes, setQuotes] = useState<YahooQuote[]>([]);
  const baseline = SIP_INDEX_INCEPTION_BASELINE;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const load = async () => {
    setRefreshing(true);
    try {
      const q = await fetchQuotes(SIP_INDEX_Y_SYMBOLS);
      setQuotes(q);
      setLastUpdated(new Date());
    } catch {
      /* swallow */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Inception baseline is canonical (May 1, 2026) — no fetch needed.

  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const snap = useMemo(
    () => computeSipIndexFromInception(quotes, baseline),
    [quotes, baseline],
  );
  const score = sipIndexSentimentScore(snap);
  const sentiment = sipSentimentLabel(score);
  const prob = sipProbabilityModel(snap);

  const positive = snap.changePct >= 0;
  const watchlist = SIP_INDEX_TV_SYMBOLS;
  const quoteBySymbol = useMemo(
    () => new Map(quotes.map((quote) => [quote.symbol, quote])),
    [quotes],
  );
  const liveBtcPrice = quoteBySymbol.get("BTC-USD")?.regularMarketPrice ?? null;
  const liveMstrPrice = quoteBySymbol.get("MSTR")?.regularMarketPrice ?? null;
  const livePrices = useMemo(
    () => ({
      BTC: liveBtcPrice,
      MSTR: liveMstrPrice,
      STRC: quoteBySymbol.get("STRC")?.regularMarketPrice ?? null,
      STRD: quoteBySymbol.get("STRD")?.regularMarketPrice ?? null,
      STRK: quoteBySymbol.get("STRK")?.regularMarketPrice ?? null,
      STRF: quoteBySymbol.get("STRF")?.regularMarketPrice ?? null,
    }),
    [quoteBySymbol, liveBtcPrice, liveMstrPrice],
  );

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-16">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-start justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <Eye className="h-3.5 w-3.5" />
                CIP Oracle
              </div>
              <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">
                CIPX Index Oracle
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                A live, dynamic read on the Saylor Index Protocol — unified price action,
                probability scoring and sentiment surfacing for the full constituent basket.
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={load}
                disabled={refreshing}
                className="gap-2"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              {lastUpdated && (
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  Updated {lastUpdated.toLocaleTimeString()}
                </span>
              )}
            </div>
          </motion.div>

          {/* Hero — three separate cards: CIPX Index, Live $CIP Price, Sentiment */}
          <div className="mb-6 grid gap-4 md:grid-cols-3">
            {/* CIPX Index */}
            <Card className="overflow-hidden border-border/60">
              <CardContent className="p-6">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  CIPX Index (live)
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-4xl font-bold tabular-nums text-foreground notranslate">
                    {loading ? "—" : fmt(snap.value)}
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Base 1,000.00 · weighted across {Object.keys(WEIGHTS).length} constituents
                </div>
                {(() => {
                  const itdPct = sipInceptionReturnPct(snap);
                  const itdUp = itdPct >= 0;
                  return (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Live · 24H
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            positive ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {positive ? "+" : ""}
                          {fmt(snap.changePct)}%
                        </div>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Since CIP Inception
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            itdUp ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {itdUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {itdUp ? "+" : ""}
                          {fmt(itdPct)}%
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">BTC</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground notranslate">
                      {liveBtcPrice ? `$${(liveBtcPrice / 1000).toFixed(1)}K` : "—"}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">MSTR</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground notranslate">
                      {liveMstrPrice ? `$${liveMstrPrice.toFixed(2)}` : "—"}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Base</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground">1,000</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live $CIP Price */}
            <Card className="overflow-hidden border-border/60">
              <CardContent className="p-6">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Live $CIP Price
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-4xl font-bold tabular-nums text-primary notranslate">
                    {loading ? "—" : `$${(snap.value / 10000).toFixed(4)}`}
                  </span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  $CIP = CIPX Index ÷ 10,000 · peg fixed
                </div>
                {(() => {
                  const itdPct = sipInceptionReturnPct(snap);
                  const itdUp = itdPct >= 0;
                  return (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Live · 24H
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            positive ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {positive ? "+" : ""}
                          {fmt(snap.changePct)}%
                        </div>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Since CIP Inception
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            itdUp ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {itdUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {itdUp ? "+" : ""}
                          {fmt(itdPct)}%
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Peg</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground">÷10,000</div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Inception</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground notranslate">$0.1000</div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Δ24h</div>
                    <div
                      className={`mt-0.5 font-semibold tabular-nums notranslate ${
                        positive ? "text-emerald-500" : "text-red-500"
                      }`}
                    >
                      {loading
                        ? "—"
                        : `${positive ? "+" : "-"}$${Math.abs(
                            (snap.value / 10000) - (snap.value / 10000) / (1 + snap.changePct / 100),
                          ).toFixed(4)}`}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Sentiment */}
            <Card className="overflow-hidden border-border/60">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    CIP Sentiment
                  </div>
                  <Badge
                    variant="outline"
                    className={`px-2 py-0.5 text-[10px] font-semibold ${
                      sentiment.tone === "bull"
                        ? "border-emerald-500/30 text-emerald-500"
                        : sentiment.tone === "bear"
                          ? "border-red-500/30 text-red-500"
                          : "border-border text-muted-foreground"
                    }`}
                  >
                    <Sparkles className="mr-1 h-3 w-3" />
                    {sentiment.label} · {score} · Composite

                  </Badge>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-4xl font-bold tabular-nums text-foreground notranslate">
                    {score}
                  </span>
                  <span className="text-sm text-muted-foreground">/ 100</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Oracle sentiment score · 0 bearish → 100 bullish
                </div>
                {(() => {
                  const itdPct = sipInceptionReturnPct(snap);
                  const itdUp = itdPct >= 0;
                  return (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Live · 24H
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            positive ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {positive ? "+" : ""}
                          {fmt(snap.changePct)}%
                        </div>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background/40 p-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Since CIP Inception
                        </div>
                        <div
                          className={`mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            itdUp ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {itdUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                          {itdUp ? "+" : ""}
                          {fmt(itdPct)}%
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <div className="mt-3 grid grid-cols-3 gap-2 text-[10px]">
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Regime</div>
                    <div className="mt-0.5 font-semibold text-foreground">
                      {sentiment.tone === "bull" ? "Risk-On" : sentiment.tone === "bear" ? "Risk-Off" : "Neutral"}
                    </div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">Signal Window</div>
                    <div className="mt-0.5 font-semibold text-foreground">24H</div>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background/40 p-2">
                    <div className="uppercase tracking-wider text-muted-foreground">σ Basket</div>
                    <div className="mt-0.5 font-semibold tabular-nums text-foreground">{fmt(prob.sigma)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Probability + Sentiment dashboard */}
          <section className="mb-6 grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  Probability — Up Day
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tabular-nums text-emerald-500">{prob.pUp}%</div>
                <Progress value={prob.pUp} className="mt-3 h-2" />
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Bias</span>
                  <span className="font-semibold text-foreground">
                    {prob.pUp >= 60 ? "Strong Bull" : prob.pUp >= 50 ? "Lean Bull" : prob.pUp >= 40 ? "Lean Bear" : "Strong Bear"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Logistic model on weighted index drift normalised by constituent dispersion (σ = {fmt(prob.sigma)}).
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <TrendingDown className="h-4 w-4 text-red-500" />
                  Probability — Down Day
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tabular-nums text-red-500">{prob.pDown}%</div>
                <Progress value={prob.pDown} className="mt-3 h-2" />
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Downside risk</span>
                  <span className="font-semibold text-foreground">
                    {prob.pDown >= 60 ? "Elevated" : prob.pDown >= 45 ? "Moderate" : "Contained"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Complement of the bullish probability — recalculated each refresh against live basket dispersion.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Zap className="h-4 w-4 text-amber-500" />
                  Breakout Pressure
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold tabular-nums text-amber-500">{prob.pBreakout}%</div>
                <Progress value={prob.pBreakout} className="mt-3 h-2" />
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Range posture</span>
                  <span className="font-semibold text-foreground">
                    {prob.pBreakout >= 70 ? "Coiled" : prob.pBreakout >= 40 ? "Building" : "Range-bound"}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Magnitude of the index move scaled to a 3% reference band — proxies imminent regime shift.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Sentiment gauge bar — shared component, with 24H/ITD toggle */}
          <Card className="mb-6">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Gauge className="h-4 w-4 text-primary" />
                Oracle Sentiment Gauge
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SipSentimentGauge snap={snap} loading={loading} />
              <div className="mt-3 flex justify-end text-[10px] uppercase tracking-wider text-muted-foreground tabular-nums">
                {lastUpdated
                  ? `Updated ${lastUpdated.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${lastUpdated.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}`
                  : "Updating…"}
              </div>
            </CardContent>
          </Card>

          {/* Unified chart */}
          <section className="mb-6">
            <div className="mb-3 flex items-center gap-3">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Unified Index Chart
              </h2>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="overflow-hidden rounded-xl border border-border">
              <TradingViewWidget
                symbol="NASDAQ:MSTR"
                watchlist={watchlist}
                height={520}
              />
            </div>
          </section>

          {/* CIP Live Pricing Calculator */}
          <section className="mb-6">
            <SaylorIndexProtocolCalculator
              liveIndexValue={snap.value}
              liveBtcPrice={liveBtcPrice}
              liveMstrPrice={liveMstrPrice}
              livePrices={livePrices}
            />
          </section>

          {/* Contribution table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Constituent Contribution</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2 text-left">Ticker</th>
                      <th className="px-4 py-2 text-right">Weight</th>
                      <th className="px-4 py-2 text-right">Change %</th>
                      <th className="px-4 py-2 text-right">Index Contribution (bps)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snap.contributions.map((c) => {
                      const pos = c.contribution >= 0;
                      return (
                        <tr key={c.ticker} className="border-b border-border/60">
                          <td className="px-4 py-2 font-semibold notranslate">{c.ticker}</td>
                          <td className="px-4 py-2 text-right tabular-nums">
                            {(c.weight * 100).toFixed(1)}%
                          </td>
                          <td
                            className={`px-4 py-2 text-right tabular-nums ${
                              c.changePct >= 0 ? "text-emerald-500" : "text-red-500"
                            }`}
                          >
                            {c.changePct >= 0 ? "+" : ""}
                            {fmt(c.changePct)}%
                          </td>
                          <td
                            className={`px-4 py-2 text-right tabular-nums ${
                              pos ? "text-emerald-500" : "text-red-500"
                            }`}
                          >
                            {pos ? "+" : ""}
                            {fmt(c.contribution * 100, 1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <p className="mt-4 mb-8 text-[11px] text-muted-foreground">
            Oracle outputs are model-derived from live quote data. Educational only — not
            investment advice.
          </p>
        </div>
      </main>
    </div>
  );
};

export default Oracle;

