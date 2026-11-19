// @ts-nocheck — imported CIP code, kept close to the source project.
// /cipx-index — Saylor Index Protocol explainer + live index price.
// The pricing engine is shared with the CIP Oracle (/oracle) so that
// the two surfaces are always perfectly consistent.
import { useEffect, useMemo, useState } from "react";
import { Link } from "@/sip/router-shim";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Coins,
  Eye,
  Info,
  Layers,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Workflow,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/sip/components/ui/tooltip";
import Navbar from "@/sip/components/Navbar";
import SipSentimentGauge from "@/sip/components/SipSentimentGauge";
import TradingViewWidget from "@/sip/components/analyst/TradingViewWidget";
import TradingViewMiniChart from "@/sip/components/analyst/TradingViewMiniChart";
import ConstituentResearchDialog from "@/sip/components/marketdata/ConstituentResearchDialog";
import SipIndexInceptionChart from "@/sip/components/marketdata/SipIndexInceptionChart";
import SipIndexWeightedContributionChart from "@/sip/components/marketdata/SipIndexWeightedContributionChart";
import SipRegressionPanel from "@/sip/components/marketdata/SipRegressionPanel";
import SipSensitivityLab from "@/sip/components/marketdata/SipSensitivityLab";
import ConstituentSentimentBar, {
  SentimentModeToggle,
  type SentimentMode,
} from "@/sip/components/marketdata/ConstituentSentimentBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { fetchChart, fetchQuotes, type YahooQuote } from "@/sip/lib/yahoo";
import { useRouteSeoOverride } from "@/sip/hooks/useRouteSeoOverride";
import { setSipIndexDatasetJsonLd, upsertNamedJsonLd } from "@/sip/lib/seo";
import {
  computeSipIndexFromInception,
  sipConstituentSentimentScore,
  sipSentimentLabel,
  sipIndexSentimentScore,
  sipTickerInceptionPct,
  SIP_INDEX_BASE,
  SIP_INDEX_INCEPTION,
  SIP_INDEX_INCEPTION_LABEL,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_TV_SYMBOLS,
  SIP_INDEX_WEIGHTS,
  SIP_INDEX_Y_SYMBOLS,
} from "@/sip/lib/sipIndex";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

interface ConstituentRow {
  ticker: string;
  line1: string;
  line2: string;
  exchange: string;
  tvSymbol: string;
  weight: number;
  price: number | null;
  changePct: number;
}

const ConstituentCard = ({
  c,
  snap,
}: {
  c: ConstituentRow;
  snap: import("@/sip/lib/sipIndex").SipIndexSnapshot;
}) => {
  const [mode, setMode] = useState<SentimentMode>("24h");
  const pos = c.changePct >= 0;
  const incepPct = sipTickerInceptionPct(c.ticker, c.price);
  const baseline = SIP_INDEX_INCEPTION_BASELINE[c.ticker];
  const blendedScore = sipConstituentSentimentScore(incepPct, c.changePct);
  return (
    <Card className="overflow-hidden border-border/60">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <div className="text-base font-bold tracking-tight text-foreground notranslate">
                {c.ticker}
              </div>
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`How ${c.ticker} sentiment is calculated`}
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Info className="h-3 w-3" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="max-w-[260px] text-[11px] leading-snug">
                    <div className="font-semibold text-foreground">{c.ticker} sentiment math</div>
                    <div className="mt-1 space-y-1 text-muted-foreground">
                      <div>
                        <span className="font-semibold text-foreground">Inception baseline:</span>{" "}
                        ${baseline != null ? fmt(baseline) : "—"} (close on {SIP_INDEX_INCEPTION_LABEL}).
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">Since-inception:</span>{" "}
                        (live ÷ baseline − 1) ={" "}
                        <span className="tabular-nums">
                          {incepPct >= 0 ? "+" : ""}
                          {fmt(incepPct)}%
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">24H:</span>{" "}
                        <span className="tabular-nums">
                          {c.changePct >= 0 ? "+" : ""}
                          {fmt(c.changePct)}%
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">Score:</span> blend
                        (60% inception + 40% 24H), clamped ±20%, mapped 0–100 ={" "}
                        <span className="tabular-nums">{blendedScore}</span>
                      </div>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              <div>{c.line1}</div>
              <div>{c.line2}</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-semibold tabular-nums text-foreground notranslate">
              {c.price != null ? `$${fmt(c.price)}` : "—"}
            </div>
            <div
              className={`flex items-center justify-end gap-1 text-xs font-semibold tabular-nums ${
                pos ? "text-emerald-500" : "text-red-500"
              }`}
            >
              {pos ? "+" : ""}
              {fmt(c.changePct)}%
              <span className="rounded border border-border/60 px-1 py-0 text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
                24H
              </span>
            </div>
          </div>
        </div>

        {/* Sentiment bar (toggle hidden — rendered in footer) */}
        <div className="mt-3">
          <ConstituentSentimentBar
            changePct24h={c.changePct}
            inceptionPct={incepPct}
            mode={mode}
            onModeChange={setMode}
            hideToggle
          />
        </div>

        {/* Footer: sliding toggle replaces the exchange label */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <SentimentModeToggle mode={mode} onChange={setMode} />
          <div className="flex items-center gap-1.5">
            <ConstituentResearchDialog
              ticker={c.ticker}
              name={c.line1}
              tvSymbol={c.tvSymbol}
              snap={snap}
            />
            <Link
              to={`/cip-stack?ticker=${c.ticker}`}
              className="inline-flex h-6 items-center gap-1 rounded-md border border-border px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              Page <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

const SipIndex = () => {
  useRouteSeoOverride({
    title: "CIPX Index — Live Price & Constituents",
    description:
      "Live Saylor Index Protocol price, constituents, sentiment, and inception chart — the benchmark for the Strategy ecosystem.",
  });
  useEffect(() => {
    setSipIndexDatasetJsonLd();
    return () => upsertNamedJsonLd("cip-index-dataset", null);
  }, []);
  const [quotes, setQuotes] = useState<YahooQuote[]>([]);
  const baseline = SIP_INDEX_INCEPTION_BASELINE;
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  // Inception baseline is canonical (May 1, 2026) — no fetch needed.

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (alive) setNow(new Date());
      try {
        const q = await fetchQuotes(SIP_INDEX_Y_SYMBOLS);
        if (alive) setQuotes(q);
      } catch {
        /* swallow */
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const snap = useMemo(
    () => computeSipIndexFromInception(quotes, baseline),
    [quotes, baseline],
  );
  // Blended inception (60%) + 24H (40%) — aligns with the "since May 1, 2026" label.
  const score = sipIndexSentimentScore(snap);
  const sentiment = sipSentimentLabel(score);
  const positive = snap.changePct >= 0;

  // Surface friendly metadata (full names, exchanges) for the constituent grid.
  const DESCRIPTIONS: Record<string, { line1: string; line2: string }> = {
    MSTR: { line1: "Strategy Inc.", line2: "Class A Common" },
    STRC: { line1: "Strategy Inc.", line2: "Variable Series A Stretch" },
    STRD: { line1: "Strategy Inc.", line2: "10% Series A Preferred Perpetual Stride" },
    STRK: { line1: "Strategy Inc.", line2: "8% Series A Preferred Perpetual Strike" },
    STRF: { line1: "Strategy Inc.", line2: "10% Series A Preferred Perpetual Strife" },
    BTC: { line1: "Bitcoin (Spot)", line2: "Spot Bitcoin Price" },
  };
  const constituentMeta = useMemo(() => {
    return Object.keys(SIP_INDEX_WEIGHTS).map((tk) => {
      const meta = ANALYST_SYMBOLS.find((s) => s.ticker === tk);
      const live = snap.contributions.find((c) => c.ticker === tk);
      const desc = DESCRIPTIONS[tk] ?? { line1: meta?.name ?? tk, line2: "" };
      return {
        ticker: tk,
        line1: desc.line1,
        line2: desc.line2,
        exchange: meta?.exchange ?? "—",
        tvSymbol: meta?.tvSymbol ?? "",
        weight: SIP_INDEX_WEIGHTS[tk],
        price: live?.price ?? null,
        changePct: live?.changePct ?? 0,
      };
    });
  }, [snap]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        {/* ---------------- HERO ---------------- */}
        <section className="relative overflow-hidden border-b border-border bg-background">
          <div className="relative mx-auto max-w-7xl px-4 pb-12 pt-28 sm:px-6 sm:pb-16 sm:pt-32">

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-end"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  <Activity className="h-3.5 w-3.5" />
                  Saylor Index Protocol V1.1
                </div>
                <h1 className="mt-3 text-4xl font-bold leading-tight text-foreground sm:text-5xl">
                  The On-Chain Index For
                  <br />
                  <span className="whitespace-nowrap" style={{ color: "hsl(18 90% 55%)" }}>
                    The Strategy Economy.
                  </span>
                </h1>
                <p className="mt-4 max-w-xl text-base text-muted-foreground">
                  CIP is a dollar-weighted basket of MSTR, BTC and the four Strategy preferreds
                  (STRC, STRD, STRK, STRF) — equal $ allocated to each leg at the
                  May 1, 2026 inception and held thereafter, so one ticker captures the full
                  surface area of Saylor&rsquo;s Bitcoin treasury thesis.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button asChild size="lg" variant="outline" className="gap-2">
                    <Link to="/sip-signals">
                      <Activity className="h-4 w-4" />
                      CIP Signals
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="gap-2">
                    <Link to="/sip-token">
                      <Coins className="h-4 w-4" />
                      CIP Token
                    </Link>
                  </Button>
                  <Button asChild size="lg" className="gap-2">
                    <Link to="/oracle">
                      <Eye className="h-4 w-4" />
                      CIP Oracle
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Live index ticker card */}
              <Card className="border-border/60 bg-card/80 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      CIPX Index · live
                    </span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-semibold ${
                        sentiment.tone === "bull"
                          ? "border-emerald-500/40 text-emerald-500"
                          : sentiment.tone === "bear"
                            ? "border-red-500/40 text-red-500"
                            : "border-border text-muted-foreground"
                      }`}
                    >
                      <Sparkles className="mr-1 h-3 w-3" />
                      {sentiment.label} · {score} · Composite

                    </Badge>
                  </div>
                  <div className="mt-3 flex items-baseline gap-3">
                    <span className="text-5xl font-bold tabular-nums text-foreground notranslate">
                      {loading ? "—" : fmt(snap.value)}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${
                        positive ? "text-emerald-500" : "text-red-500"
                      }`}
                    >
                      {positive ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : (
                        <TrendingDown className="h-4 w-4" />
                      )}
                      {positive ? "+" : ""}
                      {fmt(snap.change)} ({positive ? "+" : ""}
                      {fmt(snap.changePct)}%)
                      <Badge
                        variant="outline"
                        className="ml-1 border-border/60 px-1.5 py-0 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground"
                      >
                        24H
                      </Badge>
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })} · One Ticker for the Entire Strategy Stack.
                  </div>

                  {/* Performance since inception */}
                  {(() => {
                    const incepPct = (snap.value / SIP_INDEX_BASE - 1) * 100;
                    const incepAbs = snap.value - SIP_INDEX_BASE;
                    const up = incepPct >= 0;
                    return (
                      <div className="mt-3 flex items-center justify-between rounded-md border border-border/60 bg-background/40 px-3 py-2">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Since CIP Inception
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {SIP_INDEX_INCEPTION_LABEL} → today
                          </span>
                        </div>
                        <div
                          className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${
                            up ? "text-emerald-500" : "text-red-500"
                          }`}
                        >
                          {up ? (
                            <TrendingUp className="h-4 w-4" />
                          ) : (
                            <TrendingDown className="h-4 w-4" />
                          )}
                          {up ? "+" : ""}
                          {fmt(incepAbs)} ({up ? "+" : ""}
                          {fmt(incepPct)}%)
                        </div>
                      </div>
                    );
                  })()}

                  {/* Sentiment gauge (shared, with 24H/ITD toggle) */}
                  <div className="mt-5">
                    <SipSentimentGauge snap={snap} size="sm" hideIndicator loading={loading} />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* ---------------- WHAT IS CIP ---------------- */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="mb-8 max-w-3xl">
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              What is the CIPX Index?
            </div>
            <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
              One ticker for the entire Saylor stack.
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Owning &ldquo;Bitcoin via Saylor&rdquo; isn&rsquo;t a single trade — it&rsquo;s
              MSTR equity, the Bitcoin spot it sits on, and the preferred capital stack that
              funds the next purchase. CIP collapses that surface into one normalised price so
              traders, treasuries and oracles have a single number to reference.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                icon: Layers,
                title: "Composite, not derivative",
                body: "A dollar-weighted basket — each leg starts at exactly 1/6 of the $1,000 notional on May 1, 2026 and is held thereafter.",
              },
              {
                icon: Scale,
                title: "Mathematically transparent",
                body: "Index = 1,000 × (1/6) · Σ (priceᵢ,t / priceᵢ,May-1-2026). Buy-and-hold, no discretionary committee, balancing performed 1× per day at 3:59 PM EST daily. BTC perpetual.",
              },
              {
                icon: Workflow,
                title: "Powers the CIP Oracle",
                body: "The same index value drives sentiment, probability and breakout scores in real time.",
              },
            ].map((c) => (
              <Card key={c.title} className="border-border/60">
                <CardHeader className="pb-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <c.icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="mt-3 text-base">{c.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">{c.body}</CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* ---------------- INTERACTIVE CHART ---------------- */}
        <section className="mx-auto max-w-7xl space-y-6 px-4 pt-12 sm:px-6">
          <SipIndexInceptionChart />
          <SipIndexWeightedContributionChart />
        </section>


        {/* ---------------- REGRESSION + BTC SENSITIVITY ---------------- */}
        <SipRegressionPanel />
        <SipSensitivityLab />

        {/* ---------------- METHODOLOGY ---------------- */}
        <section className="border-y border-border bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  Methodology
                </div>
                <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
                  How the index is priced.
                </h2>
                <p className="mt-3 text-sm text-muted-foreground">
                  The CIPX Index is dollar-weighted. Each constituent is allocated exactly
                  1/6 of the $1,000 notional on May 1, 2026 (the inception baseline), and
                  the implied unit count for each leg is held fixed thereafter — no daily
                  rebalancing, no dividend accrual layered into the print.
                </p>

                <ol className="mt-6 space-y-4 text-sm">
                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      1
                    </span>
                    <div>
                      <div className="font-semibold text-foreground">Pull live quotes</div>
                      <div className="text-muted-foreground">
                        MSTR, STRC, STRD, STRK, STRF, BTC — live regular-market price.
                      </div>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      2
                    </span>
                    <div>
                      <div className="font-semibold text-foreground">Compare to May 1, 2026 baseline</div>
                      <div className="text-muted-foreground">
                        Compute priceᵢ,t / priceᵢ,May-1-2026 for each leg. Baselines: BTC 78,331.20 ·
                        MSTR 177.17 · STRK 79.69 · STRF 101.00 · STRC 99.86 · STRD 77.19.
                      </div>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      3
                    </span>
                    <div>
                      <div className="font-semibold text-foreground">Average and anchor</div>
                      <div className="text-muted-foreground">
                        Index = 1,000 × (1/6) · Σ (priceᵢ,t / priceᵢ,baseline). Published every 60 seconds.
                      </div>
                    </div>
                  </li>
                  <li className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      4
                    </span>
                    <div>
                      <div className="font-semibold text-foreground">Feed the Oracle</div>
                      <div className="text-muted-foreground">
                        Same number drives the CIP Oracle&rsquo;s sentiment + probability model.
                      </div>
                    </div>
                  </li>
                </ol>
              </div>

              {/* Formula card */}
              <Card className="border-border/60 bg-card/80">
                <CardHeader>
                  <CardTitle className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Pricing Formula</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg border border-border bg-background p-4 font-mono text-sm">
                    <div className="text-muted-foreground">
                      // CIPX Index value (dollar-weighted, buy-and-hold)
                    </div>
                    <div className="mt-1 text-foreground">
                      Index = {fmt(SIP_INDEX_BASE, 0)} × (1/6) · Σ (<span className="text-primary">priceᵢ,t</span> / <span className="text-primary">priceᵢ,base</span>)
                    </div>
                    <div className="mt-3 text-muted-foreground">
                      base = May 1, 2026 close for each of MSTR, STRC, STRD, STRK, STRF, BTC
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-2">
                    {Object.keys(SIP_INDEX_WEIGHTS).map((tk) => (
                      <div
                        key={tk}
                        className="rounded-md border border-border bg-background p-2 text-center"
                      >
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {tk}
                        </div>
                        <div className="mt-1 text-sm font-bold text-foreground notranslate sm:text-base">
                          16.667%
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-muted-foreground">
                    Equal-weight construction means a 1% move in any single constituent shifts
                    the index by ~0.1667% — predictable, auditable, oracle-friendly.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* ---------------- CONSTITUENTS ---------------- */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Constituents
              </div>
              <h2 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">
                The Six Tickers That Move the Index
              </h2>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {constituentMeta.map((c) => (
              <ConstituentCard key={c.ticker} c={c} snap={snap} />
            ))}
          </div>
        </section>

        {/* ---------------- CHART ---------------- */}
        <section id="live-index" className="border-t border-border bg-muted/20 scroll-mt-20">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            <div className="mb-4 flex items-center gap-3">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                CIPX Index — Reference Chart
              </h2>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <TradingViewWidget
                symbol="NASDAQ:MSTR"
                watchlist={SIP_INDEX_TV_SYMBOLS}
                height={560}
              />
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">
              Anchor symbol: NASDAQ:MSTR · watchlist mirrors the six CIP constituents. For the
              live composite value and probability scoring, open the{" "}
              <Link to="/oracle" className="text-primary underline-offset-4 hover:underline">
                CIP Oracle
              </Link>
              .
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <Card className="border-primary/30 bg-gradient-to-br from-primary/10 via-background to-background">
            <CardContent className="flex flex-col gap-4 p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xl font-bold text-foreground">
                  Ready to Join Our Community?
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Explore the index, the token, and the Oracle to see live sentiment
                  and probability signals.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="outline" className="gap-2">
                  <Link to="/sip-signals">
                    <Activity className="h-4 w-4" />
                    CIP Signals
                  </Link>
                </Button>
                <Button asChild variant="outline" className="gap-2">
                  <Link to="/sip-token">
                    <Coins className="h-4 w-4" />
                    CIP Token
                  </Link>
                </Button>
                <Button asChild className="gap-2">
                  <Link to="/oracle">
                    <Eye className="h-4 w-4" />
                    CIP Oracle
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
};

export default SipIndex;
