// @ts-nocheck — imported CIP code, kept close to the source project.
// /sentiment — Per-symbol TradingView mini chart + community sentiment voting.
// Layout: community sentiment on the LEFT, trading widget in the CENTER.
// Each row also exposes an "Ask AI" button that opens a right-side drawer with
// AI-generated research prompts for that ticker. Picking a prompt sends it to
// /analyst as a pre-filled query.
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "@/sip/router-shim";
import { motion } from "framer-motion";
import { Activity, Sparkles, FileSearch, FlaskConical, Wallet, AlertCircle, ExternalLink } from "lucide-react";
import Navbar from "@/sip/components/Navbar";
import TradingViewMiniChart from "@/sip/components/analyst/TradingViewMiniChart";
import SymbolVotePanel from "@/sip/components/analyst/SignedSymbolVotePanel";
import SaylorPresidentVotePanel from "@/sip/components/analyst/SignedSaylorPresidentVotePanel";

import SymbolQuestions from "@/sip/components/analyst/SymbolQuestions";
import { Button } from "@/sip/components/ui/button";
import { Skeleton } from "@/sip/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/sip/components/ui/sheet";
import { supabase } from "@/sip/sb";
import { cn } from "@/sip/lib/utils";
import { splitLangFromPath, withLang } from "@/sip/lib/i18n";
import {
  ANALYST_SYMBOLS,
  SYMBOL_GROUPS,
  type AnalystSymbol,
} from "@/sip/lib/analystSymbols";
import { useRouteSeoOverride } from "@/sip/hooks/useRouteSeoOverride";
import { PageHeader } from "@/components/site/PageHeader";

interface ResearchData {
  summary?: string;
  keyFactors?: string[];
  bullCase?: string;
  bearCase?: string;
  recentNews?: { headline: string; source: string; date: string; url: string }[];
  outlook?: "bullish" | "neutral" | "bearish";
  confidence?: "low" | "medium" | "high";
  rationale?: string;
  asOf?: string;
}

interface DeepReport {
  executiveSummary?: string;
  thesis?: string;
  fundamentals?: string[];
  technicals?: string[];
  catalysts?: { title: string; date?: string; impact: "bullish" | "neutral" | "bearish"; detail: string }[];
  risks?: string[];
  valuation?: string;
  scenarios?: { bull: string; base: string; bear: string };
  outlook?: "bullish" | "neutral" | "bearish";
  confidence?: "low" | "medium" | "high";
  rating?: "Strong Buy" | "Buy" | "Hold" | "Sell" | "Strong Sell";
  recentNews?: { headline: string; source: string; date: string; url: string }[];
  asOf?: string;
}

interface LiveQuote {
  price?: number | null;
  change?: number | null;
  percent_change?: number | null;
  currency?: string | null;
  exchange?: string | null;
  asOf?: string | null;
}

const Analyst = () => {
  useRouteSeoOverride({
    title: "CIP Sentiment — Per-Symbol Charts & Community Votes",
    description:
      "Live TradingView charts and community sentiment voting for every MSTR-ecosystem ticker, with one-click Ask AI prompts that hand off to CIP Analyst.",
  });
  const navigate = useNavigate();
  const location = useLocation();
  const { slug } = splitLangFromPath(location.pathname);

  const [askAiSymbol, setAskAiSymbol] = useState<AnalystSymbol | null>(null);
  const [researchSymbol, setResearchSymbol] = useState<AnalystSymbol | null>(null);
  const [research, setResearch] = useState<ResearchData | null>(null);
  const [researchQuote, setResearchQuote] = useState<LiveQuote | null>(null);
  const [researchFetchedAt, setResearchFetchedAt] = useState<string | null>(null);
  const [researchSources, setResearchSources] = useState<string[]>([]);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  // CIP Research (long-form report) overlay state
  const [reportSymbol, setReportSymbol] = useState<AnalystSymbol | null>(null);
  const [report, setReport] = useState<DeepReport | null>(null);
  const [reportQuote, setReportQuote] = useState<LiveQuote | null>(null);
  const [reportFetchedAt, setReportFetchedAt] = useState<string | null>(null);
  const [reportSources, setReportSources] = useState<string[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    if (!researchSymbol) return;
    let cancelled = false;
    setResearchLoading(true);
    setResearchError(null);
    setResearch(null);
    setResearchQuote(null);
    setResearchFetchedAt(null);
    setResearchSources([]);
    supabase.functions
      .invoke("analyst-research", {
        body: {
          ticker: researchSymbol.ticker,
          name: researchSymbol.name,
          exchange: researchSymbol.exchange,
          ySymbol: researchSymbol.ySymbol,
        },
      })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        setResearch(data?.research ?? null);
        setResearchQuote(data?.quote ?? null);
        setResearchFetchedAt(data?.fetchedAt ?? null);
        setResearchSources(Array.isArray(data?.sources) ? data.sources : []);
      })
      .catch((e) => {
        if (!cancelled) setResearchError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setResearchLoading(false);
      });
    return () => { cancelled = true; };
  }, [researchSymbol?.ticker]);

  useEffect(() => {
    if (!reportSymbol) return;
    let cancelled = false;
    setReportLoading(true);
    setReportError(null);
    setReport(null);
    setReportQuote(null);
    setReportFetchedAt(null);
    setReportSources([]);
    supabase.functions
      .invoke("analyst-deep-research", {
        body: {
          ticker: reportSymbol.ticker,
          name: reportSymbol.name,
          exchange: reportSymbol.exchange,
          ySymbol: reportSymbol.ySymbol,
        },
      })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        setReport(data?.report ?? null);
        setReportQuote(data?.quote ?? null);
        setReportFetchedAt(data?.fetchedAt ?? null);
        setReportSources(Array.isArray(data?.sources) ? data.sources : []);
      })
      .catch((e) => {
        if (!cancelled) setReportError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });
    return () => { cancelled = true; };
  }, [reportSymbol?.ticker]);

  const grouped = useMemo(() => {
    const out: Record<AnalystSymbol["group"], AnalystSymbol[]> = {
      Crypto: [],
      "Common Stock": [],
      "Preferred Stock": [],
      Index: [],
      International: [],
      "ETF / Leveraged": [],
      "Income ETF": [],
    };
    for (const s of ANALYST_SYMBOLS) out[s.group].push(s);
    return out;
  }, []);

  // Send the picked prompt to /analyst via sessionStorage; AnalystAdvanced
  // reads `sip:askAi:pending` on mount and runs it as the first research turn.
  const sendPromptToAnalyst = (prompt: string) => {
    try {
      sessionStorage.setItem("sip:askAi:pending", prompt);
    } catch {
      /* ignore */
    }
    setAskAiSymbol(null);
    navigate(withLang("/analyst", slug));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <PageHeader as="div" className="page-head-inset !pt-0" eyebrow="CIP Sentiment" primary="Sentiment Dashboard." secondary="Vote Bullish or Bearish." lede="Live pricing for every Strategy listing. Vote Bullish or Bearish, and weigh in on community topics and governance." />
        </motion.div>

        <section className="space-y-10">
          {SYMBOL_GROUPS.map((group) => {
            const symbols = grouped[group];
            if (!symbols || symbols.length === 0) return null;
            return (
              <div key={group} className="space-y-3">
                <div className="flex items-center gap-3">
                  <Activity className="h-4 w-4 text-primary" />
                  <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    {group}
                  </h2>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <div className="space-y-3">
                  {symbols.map((symbol) => (
                    <motion.div
                      key={symbol.tvSymbol}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="group overflow-hidden rounded-xl border border-border bg-background transition-colors hover:border-primary/50"
                    >
                      {/* Left: chart (fills) · Right: two vote cards side-by-side */}
                      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_640px]">
                        {/* Chart only */}
                        <div className="bg-background flex flex-col">
                          {/* Ask CIP pinned above the chart so it doesn't
                              overlap the TradingView price/description header. */}
                          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border">
                            <div className="flex items-baseline gap-2">
                              <span className="font-bold text-sm text-foreground notranslate">CIP</span>
                              <span className="text-sm text-muted-foreground notranslate">Saylor Index Protocol</span>
                            </div>
                            <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() => setReportSymbol(symbol)}
                              aria-label={`Research about ${symbol.ticker}`}
                              title="Research"
                            >
                              <FlaskConical className="h-3.5 w-3.5" />
                              Research
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() => setResearchSymbol(symbol)}
                              aria-label={`Sentiment for ${symbol.ticker}`}
                            >
                              <Activity className="h-3.5 w-3.5" />
                              Sentiment
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 border-emerald-500/40 text-xs text-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-500"
                              onClick={() => navigate(withLang("/sip-voting", slug))}
                              aria-label="View live confirmed votes"
                            >
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                              Live
                            </Button>
                            </div>
                          </div>
                          <TradingViewMiniChart
                            symbol={symbol.tvSymbol}
                            height={200}
                            dateRange="3M"
                            hideDateRange
                          />
                        </div>

                        {/* Two voting cards side-by-side on the right */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 lg:p-4 border-t border-border lg:border-t-0 lg:border-l">
                          <SymbolVotePanel ticker={symbol.ticker} />
                          <SaylorPresidentVotePanel ticker={symbol.ticker} />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        

        <p className="mt-10 text-[11px] text-muted-foreground">
          Charts via TradingView. Click "Ask AI" to open tailored research
          prompts. Sentiment votes are confirmed via a gasless MetaMask
          signature and tallied live across all wallets. Not investment advice.
        </p>
      </main>

      {/* Right-side drawer with predefined AI research prompts */}
      <Sheet
        open={askAiSymbol !== null}
        onOpenChange={(open) => !open && setAskAiSymbol(null)}
      >
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl overflow-y-auto top-16 h-[calc(100vh-4rem)] !z-40"
          overlayClassName="top-16 !z-30"
        >
          <SheetHeader className="text-left">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Ask CIP
              {askAiSymbol && (
                <span className="font-mono text-sm text-muted-foreground notranslate">
                  · {askAiSymbol.ticker}
                </span>
              )}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            {askAiSymbol && (
              <SymbolQuestions
                ticker={askAiSymbol.ticker}
                exchange={askAiSymbol.exchange}
                name={askAiSymbol.name}
                logoSlug={askAiSymbol.logoSlug}
                onPick={sendPromptToAnalyst}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Research overlay */}
      <Sheet
        open={researchSymbol !== null}
        onOpenChange={(open) => !open && setResearchSymbol(null)}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg top-16 h-[calc(100vh-4rem)] !z-40" overlayClassName="top-16 !z-30">
          <SheetHeader className="text-left">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <FileSearch className="h-3 w-3" />
              <span>AI Research Brief</span>
              {researchSymbol && (
                <>
                  <span>·</span>
                  <span className="font-mono notranslate">{researchSymbol.ticker}</span>
                </>
              )}
            </div>
            <SheetTitle className="pr-6 pt-2 leading-snug">
              {researchSymbol?.name}
            </SheetTitle>
            {researchFetchedAt && (
              <p className="text-[10px] text-muted-foreground">
                Generated {new Date(researchFetchedAt).toLocaleString()}
              </p>
            )}
          </SheetHeader>

          {researchSymbol && (
            <div className="mt-6 space-y-5">
              {researchLoading && (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-32 w-full" />
                  <p className="text-center text-[11px] text-muted-foreground">
                    Searching the latest news, reading sources, finalizing brief…
                  </p>
                </div>
              )}

              {researchError && (
                <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Research failed</p>
                    <p className="opacity-90">{researchError}</p>
                  </div>
                </div>
              )}

              {!researchLoading && !researchError && research && (
                <>
                  {researchQuote?.price != null && (
                    <section className="flex items-baseline justify-between gap-3 rounded-lg border border-border bg-card p-3">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Live quote
                        </div>
                        <div className="font-mono text-2xl font-bold tabular-nums text-foreground">
                          {researchQuote.price?.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            {researchQuote.currency ?? ""}
                          </span>
                        </div>
                      </div>
                      {typeof researchQuote.percent_change === "number" && (
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                            researchQuote.percent_change > 0
                              ? "bg-emerald-500/15 text-emerald-500"
                              : researchQuote.percent_change < 0
                                ? "bg-red-500/15 text-red-500"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {researchQuote.percent_change > 0 ? "+" : ""}
                          {researchQuote.percent_change.toFixed(2)}%
                        </span>
                      )}
                    </section>
                  )}


                  {researchSymbol?.tvSymbol && (
                    <section className="overflow-hidden rounded-lg border border-border bg-card">
                      <TradingViewMiniChart
                        symbol={researchSymbol.tvSymbol}
                        height={180}
                        dateRange="3M"
                      />
                    </section>
                  )}
                  {research.summary && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Summary
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground">
                        {research.summary}
                      </p>
                    </section>
                  )}

                  {research.outlook && (
                    <section className="rounded-lg border border-primary/30 bg-primary/5 p-3 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                        Outlook
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-[11px] font-bold uppercase",
                          research.outlook === "bullish"
                            ? "bg-emerald-500/15 text-emerald-500"
                            : research.outlook === "bearish"
                              ? "bg-red-500/15 text-red-500"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {research.outlook}
                      </span>
                      {research.confidence && (
                        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
                          {research.confidence} confidence
                        </span>
                      )}
                    </section>
                  )}

                  {research.rationale && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {research.rationale}
                    </p>
                  )}

                  {research.keyFactors && research.keyFactors.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Key factors
                      </h4>
                      <ul className="space-y-1.5">
                        {research.keyFactors.map((f, i) => (
                          <li key={i} className="flex gap-2 text-sm leading-snug text-foreground">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {(research.bullCase || research.bearCase) && (
                    <section className="grid gap-3 sm:grid-cols-2">
                      {research.bullCase && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-500">
                            Bull
                          </div>
                          <p className="text-xs leading-relaxed text-foreground">{research.bullCase}</p>
                        </div>
                      )}
                      {research.bearCase && (
                        <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3">
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-red-500">
                            Bear
                          </div>
                          <p className="text-xs leading-relaxed text-foreground">{research.bearCase}</p>
                        </div>
                      )}
                    </section>
                  )}

                  {researchSources.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Sources
                      </h4>
                      <ol className="space-y-1.5">
                        {researchSources.map((src, i) => {
                          let host = src;
                          try { host = new URL(src).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
                          return (
                            <li key={`${src}-${i}`} className="flex items-start gap-2 text-xs">
                              <span className="mt-0.5 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded bg-muted px-1 text-[10px] font-semibold text-muted-foreground">
                                {i + 1}
                              </span>
                              <a
                                href={src}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 break-all text-primary hover:underline"
                              >
                                {host}
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  )}

                  <p className="text-[10px] italic text-muted-foreground">
                    AI-generated brief. Verify before trading.
                  </p>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* CIP Research — long-form report overlay */}
      <Sheet
        open={reportSymbol !== null}
        onOpenChange={(open) => !open && setReportSymbol(null)}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg top-16 h-[calc(100vh-4rem)] !z-40" overlayClassName="top-16 !z-30">
          <SheetHeader className="text-left">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <FileSearch className="h-3 w-3" />
              <span>CIP Research Report</span>
              {reportSymbol && (
                <>
                  <span>·</span>
                  <span className="font-mono notranslate">{reportSymbol.ticker}</span>
                </>
              )}
            </div>
            <SheetTitle className="pr-6 pt-2 leading-snug">
              {reportSymbol?.name}
            </SheetTitle>
            {reportFetchedAt && (
              <p className="text-[10px] text-muted-foreground">
                Generated {new Date(reportFetchedAt).toLocaleString()}
              </p>
            )}
          </SheetHeader>

          {reportSymbol && (
            <div className="mt-6 space-y-6">
              {/* Pricing chart at top */}
              {reportSymbol.tvSymbol && (
                <section className="overflow-hidden rounded-lg border border-border bg-card">
                  <TradingViewMiniChart
                    symbol={reportSymbol.tvSymbol}
                    height={220}
                    dateRange="3M"
                  />
                </section>
              )}

              {/* Live quote pill */}
              {reportQuote?.price != null && (
                <section className="flex items-baseline justify-between gap-3 rounded-lg border border-border bg-card p-3">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Live quote
                    </div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-foreground">
                      {reportQuote.price?.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        {reportQuote.currency ?? ""}
                      </span>
                    </div>
                  </div>
                  {typeof reportQuote.percent_change === "number" && (
                    <span
                      className={cn(
                        "rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums",
                        reportQuote.percent_change > 0
                          ? "bg-emerald-500/15 text-emerald-500"
                          : reportQuote.percent_change < 0
                            ? "bg-red-500/15 text-red-500"
                            : "bg-muted text-muted-foreground",
                      )}
                    >
                      {reportQuote.percent_change > 0 ? "+" : ""}
                      {reportQuote.percent_change.toFixed(2)}%
                    </span>
                  )}
                </section>
              )}

              {reportLoading && (
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-24 w-full" />
                  <p className="text-center text-[11px] text-muted-foreground">
                    Compiling fundamentals, technicals, catalysts, and risks…
                  </p>
                </div>
              )}

              {reportError && (
                <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Report failed</p>
                    <p className="opacity-90">{reportError}</p>
                  </div>
                </div>
              )}

              {!reportLoading && !reportError && report && (
                <>
                  {(report.rating || report.outlook) && (
                    <section className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
                      {report.rating && (
                        <span className="rounded bg-primary px-2 py-0.5 text-[11px] font-bold uppercase text-primary-foreground">
                          {report.rating}
                        </span>
                      )}
                      {report.outlook && (
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[11px] font-bold uppercase",
                            report.outlook === "bullish"
                              ? "bg-emerald-500/15 text-emerald-500"
                              : report.outlook === "bearish"
                                ? "bg-red-500/15 text-red-500"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {report.outlook}
                        </span>
                      )}
                      {report.confidence && (
                        <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
                          {report.confidence} confidence
                        </span>
                      )}
                    </section>
                  )}

                  {report.executiveSummary && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Executive Summary
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground">
                        {report.executiveSummary}
                      </p>
                    </section>
                  )}

                  {report.thesis && (
                    <section className="rounded-lg border border-border bg-card p-3">
                      <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Investment Thesis
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground">{report.thesis}</p>
                    </section>
                  )}

                  {report.fundamentals && report.fundamentals.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Fundamentals
                      </h4>
                      <ul className="space-y-1.5">
                        {report.fundamentals.map((f, i) => (
                          <li key={i} className="flex gap-2 text-sm leading-snug text-foreground">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {report.technicals && report.technicals.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Technicals
                      </h4>
                      <ul className="space-y-1.5">
                        {report.technicals.map((t, i) => (
                          <li key={i} className="flex gap-2 text-sm leading-snug text-foreground">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {report.catalysts && report.catalysts.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Catalysts
                      </h4>
                      <ul className="space-y-2">
                        {report.catalysts.map((c, i) => (
                          <li key={i} className="rounded-md border border-border bg-card p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground">{c.title}</span>
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                                  c.impact === "bullish"
                                    ? "bg-emerald-500/15 text-emerald-500"
                                    : c.impact === "bearish"
                                      ? "bg-red-500/15 text-red-500"
                                      : "bg-muted text-muted-foreground",
                                )}
                              >
                                {c.impact}
                              </span>
                            </div>
                            {c.date && (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">{c.date}</div>
                            )}
                            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{c.detail}</p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {report.scenarios && (
                    <section className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-500">Bull</div>
                        <p className="text-xs leading-relaxed text-foreground">{report.scenarios.bull}</p>
                      </div>
                      <div className="rounded-lg border border-border bg-card p-3">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Base</div>
                        <p className="text-xs leading-relaxed text-foreground">{report.scenarios.base}</p>
                      </div>
                      <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-3">
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-red-500">Bear</div>
                        <p className="text-xs leading-relaxed text-foreground">{report.scenarios.bear}</p>
                      </div>
                    </section>
                  )}

                  {report.valuation && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Valuation
                      </h4>
                      <p className="text-sm leading-relaxed text-foreground whitespace-pre-line">
                        {report.valuation}
                      </p>
                    </section>
                  )}

                  {report.risks && report.risks.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Risks
                      </h4>
                      <ul className="space-y-1.5">
                        {report.risks.map((r, i) => (
                          <li key={i} className="flex gap-2 text-sm leading-snug text-foreground">
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-red-500" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {report.recentNews && report.recentNews.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Recent News
                      </h4>
                      <ul className="space-y-2">
                        {report.recentNews.map((n, i) => (
                          <li key={i} className="rounded-md border border-border bg-card p-2.5">
                            <a
                              href={n.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sm font-semibold text-primary hover:underline"
                            >
                              {n.headline}
                            </a>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {n.source} · {n.date}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {reportSources.length > 0 && (
                    <section>
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Sources
                      </h4>
                      <ol className="space-y-1.5">
                        {reportSources.map((src, i) => {
                          let host = src;
                          try { host = new URL(src).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
                          return (
                            <li key={`${src}-${i}`} className="flex items-start gap-2 text-xs">
                              <span className="mt-0.5 inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded bg-muted px-1 text-[10px] font-semibold text-muted-foreground">
                                {i + 1}
                              </span>
                              <a
                                href={src}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 break-all text-primary hover:underline"
                              >
                                {host}
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  )}

                  <p className="text-[10px] italic text-muted-foreground">
                    AI-generated research. Verify before trading. Not investment advice.
                  </p>
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>

  );
};

export default Analyst;
