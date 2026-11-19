// @ts-nocheck — imported CIP code, kept close to the source project.
// /sip-equity/:ticker — dynamic multi-tab research page for any CIP constituent.
// Mirrors the visual language of /cipx-index: hero with live ticker card, then
// a tabbed body that surfaces every data app we run against the equity
// (Chart, AI Brief, Issuer Data, Sentiment, Filings, News, Repository, Apps).
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "@/sip/router-shim";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/sip/lib/utils";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CandlestickChart,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  ExternalLink,
  FileText,
  Flame,
  FlaskConical,
  Layers,
  Library,
  LineChart,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import Navbar from "@/sip/components/Navbar";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/sip/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/sip/components/ui/tabs";
import TradingViewWidget from "@/sip/components/analyst/TradingViewWidget";
import TradingViewMiniChart from "@/sip/components/analyst/TradingViewMiniChart";
import SipPulseRail from "@/sip/components/sip/SipPulseRail";
import SipSentimentGauge from "@/sip/components/SipSentimentGauge";
import ConstituentSentimentBar from "@/sip/components/marketdata/ConstituentSentimentBar";
import SipIndexInceptionChart from "@/sip/components/marketdata/SipIndexInceptionChart";
import SipLedger from "@/sip/pages/SipLedger";
import { useSipStatCards } from "@/sip/hooks/useSipStatCards";

import SipFilings from "@/sip/pages/SipFilings";

import TickerNewsFeed from "@/sip/components/analyst/TickerNewsFeed";
import BtcAnalyticsPanel from "@/sip/components/sip/BtcAnalyticsPanel";
import SecurityAnalyticsPanel from "@/sip/components/sip/SecurityAnalyticsPanel";
import { supabase } from "@/sip/sb";
import { fetchQuotes, type YahooQuote } from "@/sip/lib/yahoo";
import { useRouteSeoOverride } from "@/sip/hooks/useRouteSeoOverride";
import { ANALYST_SYMBOLS } from "@/sip/lib/analystSymbols";
import {
  computeSipIndexFromInception,
  sipConstituentSentimentScore,
  sipInceptionReturnPct,
  sipSentimentLabel,
  sipSentimentScore,
  sipTickerInceptionPct,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_INCEPTION_LABEL,
  SIP_INDEX_WEIGHTS,
  SIP_INDEX_Y_SYMBOLS,
  SIP_INDEX_TV_SYMBOLS,
} from "@/sip/lib/sipIndex";

const fmt = (n: number, d = 2) =>
  n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

const DESCRIPTIONS: Record<string, { line1: string; line2: string; blurb: string }> = {
  MSTR: {
    line1: "Strategy Inc.",
    line2: "Class A Common Stock",
    blurb: "The flagship Bitcoin-treasury equity and operational anchor of the Saylor stack.",
  },
  STRC: {
    line1: "Strategy Inc.",
    line2: "Variable Rate Series A Stretch Preferred",
    blurb: "Variable-rate preferred funding the next layer of Bitcoin acquisitions.",
  },
  STRD: {
    line1: "Strategy Inc.",
    line2: "10% Series A Perpetual Stride Preferred",
    blurb: "Perpetual 10% yield preferred — long-duration capital for the BTC balance sheet.",
  },
  STRK: {
    line1: "Strategy Inc.",
    line2: "8% Series A Perpetual Strike Preferred",
    blurb: "8% yield perpetual preferred, lower-coupon counterpart to STRD.",
  },
  STRF: {
    line1: "Strategy Inc.",
    line2: "10% Series A Perpetual Strife Preferred",
    blurb: "10% perpetual preferred sister-series, complementary to STRD.",
  },
  BTC: {
    line1: "Bitcoin (Spot)",
    line2: "Reference spot price",
    blurb: "The reserve asset every other CIP constituent ultimately references.",
  },
};

interface Kpi { label: string; value: string; delta?: string }
interface StrategyData {
  ticker: string;
  sourceUrl: string;
  fetchedAt: string;
  featured: Record<string, Kpi | undefined>;
  kpis: Kpi[];
}

const renderMarkdown = (md: string) => {
  const lines = md.split(/\r?\n/);
  const out: JSX.Element[] = [];
  let bullets: string[] = [];
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
  const inline = (s: string) =>
    esc(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong class="text-foreground">$1</strong>')
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const flush = () => {
    if (bullets.length) {
      out.push(
        <ul key={`u${out.length}`} className="my-2 ml-5 list-disc space-y-1.5 text-sm text-muted-foreground">
          {bullets.map((b, i) => <li key={i} dangerouslySetInnerHTML={{ __html: inline(b) }} />)}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (/^[-*]\s+/.test(line)) { bullets.push(line.replace(/^[-*]\s+/, "")); continue; }
    flush();
    if (/^\*\*[^*]+\*\*$/.test(line)) {
      out.push(<h4 key={out.length} className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{line.replace(/\*\*/g, "")}</h4>);
    } else {
      out.push(<p key={out.length} className="my-1.5 text-sm leading-relaxed text-muted-foreground" dangerouslySetInnerHTML={{ __html: inline(line) }} />);
    }
  }
  flush();
  return out;
};

const KpiTile = ({ kpi }: { kpi: Kpi }) => {
  const pos = kpi.delta?.startsWith("+");
  const neg = kpi.delta?.startsWith("-");
  return (
    <div className="rounded-md border border-border bg-background/40 p-2.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{kpi.label}</div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground notranslate">{kpi.value}</div>
      {kpi.delta && (
        <div className={`mt-0.5 text-[10px] font-medium tabular-nums ${pos ? "text-emerald-500" : neg ? "text-red-500" : "text-muted-foreground"}`}>
          {kpi.delta}
        </div>
      )}
    </div>
  );
};

// --- AI Brief presentation ------------------------------------------------
const SECTION_ICONS: Record<string, typeof FileText> = {
  "TL;DR": Flame,
  "Instrument Profile": Layers,
  "Today's Drivers": Sparkles,
  "Index Contribution": LineChart,
  "Risk Factors": AlertTriangle,
  "What to Watch": Eye,
};

interface BriefSection { title: string; body: string }

const parseBriefSections = (md: string): BriefSection[] => {
  if (!md) return [];
  const lines = md.split(/\r?\n/);
  const out: BriefSection[] = [];
  let cur: BriefSection | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    const h = line.match(/^\*\*([^*]+)\*\*$/);
    if (h) {
      if (cur) out.push(cur);
      cur = { title: h[1].trim(), body: "" };
    } else if (cur) {
      cur.body += raw + "\n";
    }
  }
  if (cur) out.push(cur);
  // If the model didn't use bold headings, fall back to a single section.
  if (out.length === 0) out.push({ title: "Research Brief", body: md });
  return out;
};

const timeAgo = (iso?: string) => {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
};

const BriefView = ({
  ticker, brief, loading, error, meta, onRefresh,
}: {
  ticker: string;
  brief: string;
  loading: boolean;
  error: string | null;
  meta: { generatedAt?: string; cached?: boolean; stale?: boolean };
  onRefresh: () => void;
}) => {
  // Rename the legacy "TL;DR" section heading to "CIP Protocol Brief".
  const displayBrief = (brief || "").replace(/\*\*TL;DR\*\*/gi, "**CIP Protocol Brief**");

  return (
    <article className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        {/* Compact header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Daily AI Research
              </span>
              <span className="text-sm font-semibold text-foreground notranslate">
                {ticker} · CIP Protocol Brief
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {meta.generatedAt && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[10px] font-medium",
                  meta.stale ? "text-amber-500" : "text-emerald-500",
                )}
              >
                {meta.stale ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                Updated {timeAgo(meta.generatedAt)}
              </span>
            )}
            <span className="hidden items-center gap-1 text-[10px] text-muted-foreground sm:inline-flex">
              <Clock className="h-3 w-3" /> Refresh 00:00 UTC
            </span>
            <Button size="sm" variant="ghost" onClick={onRefresh} disabled={loading} className="h-7 gap-1.5 text-xs">
              <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} /> Refresh
            </Button>
          </div>
        </header>

        {loading && !brief ? (
          <div className="space-y-3 pt-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        ) : displayBrief ? (
          <div
            className={cn(
              "prose prose-sm sm:prose-base dark:prose-invert max-w-none",
              "prose-headings:text-foreground prose-headings:font-semibold prose-headings:tracking-tight",
              "prose-h1:text-xl prose-h2:text-lg prose-h3:text-base",
              "prose-p:text-foreground prose-li:text-foreground",
              "prose-strong:text-primary prose-a:text-primary",
              "prose-code:text-primary prose-code:bg-muted prose-code:px-1 prose-code:rounded",
              "prose-table:text-sm prose-th:text-foreground prose-td:text-foreground",
              "prose-th:border-border prose-td:border-border",
              "prose-blockquote:text-foreground prose-blockquote:border-l-4 prose-blockquote:border-primary/60 prose-blockquote:bg-primary/5 prose-blockquote:py-1 prose-blockquote:pl-4 prose-blockquote:rounded-r",
              "prose-hr:border-border",
            )}
          >
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayBrief}</ReactMarkdown>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Loading today&rsquo;s brief…</p>
        )}

        <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">
          AI-generated research — informational only, not financial advice. Sourced from live CIP price data;
          regenerated automatically once every 24 hours.
        </p>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <SipPulseRail ticker={ticker} limit={10} />
      </aside>
    </article>
  );
};


const APP_LINKS: { path: string; label: string; icon: typeof FlaskConical; tone: string; desc: (t: string) => string }[] = [
  { path: "/analyst", label: "CIP Analyst", icon: CandlestickChart, tone: "from-sky-500/30 to-cyan-500/10",
    desc: (t) => `Open the AI analyst workspace pre-tuned for ${t}.` },
  { path: "/sentiment", label: "CIP Sentiment", icon: Activity, tone: "from-amber-500/30 to-yellow-500/10",
    desc: () => "Daily sentiment dashboard across every CIP constituent." },
  { path: "/sip-voting", label: "CIP Voting", icon: ShieldCheck, tone: "from-teal-500/30 to-cyan-500/10",
    desc: (t) => `Signed community votes — see what the crowd thinks of ${t}.` },
  { path: "/sip-filings", label: "CIP Filings", icon: FileText, tone: "from-slate-500/30 to-zinc-500/10",
    desc: () => "Live SEC disclosures for every CIP-tracked entity." },
  { path: "/sip-protocol-feed", label: "CIP Protocol Feed", icon: Radar, tone: "from-rose-500/30 to-orange-500/10",
    desc: () => "Real-time news + intelligence feed across the stack." },
  { path: "/sip-signal-feed", label: "CIP Signal Feed", icon: Users, tone: "from-teal-500/30 to-cyan-500/10",
    desc: () => "Community signal feed for Bitcoin, Saylor & Strategy." },
  { path: "/sip-repository", label: "CIP Repository", icon: Library, tone: "from-emerald-500/30 to-teal-500/10",
    desc: () => "Saved research, references and write-ups." },
  { path: "/research", label: "CIP Research", icon: FlaskConical, tone: "from-violet-500/30 to-fuchsia-500/10",
    desc: (t) => `Spin up a deep-research workflow scoped to ${t}.` },
  { path: "/cipx-index", label: "CIPX Index", icon: LineChart, tone: "from-blue-500/30 to-sky-500/10",
    desc: () => "Back to the composite index — methodology + live print." },
];

interface SipEquityProps { tickerOverride?: string; embedded?: boolean; headerExtra?: React.ReactNode; tabsBarExtra?: React.ReactNode }
const SipEquity = ({ tickerOverride, embedded = false, headerExtra, tabsBarExtra }: SipEquityProps = {}) => {
  const { ticker: raw } = useParams<{ ticker: string }>();
  const ticker = (tickerOverride ?? raw ?? "").toUpperCase();
  const meta = ANALYST_SYMBOLS.find((s) => s.ticker === ticker);
  const inBasket = !!SIP_INDEX_WEIGHTS[ticker];

  useRouteSeoOverride(embedded ? undefined : {
    title: meta ? `${ticker} — CIP Research` : "CIP Equity Research",
    description: meta
      ? `Live price, sentiment, AI brief, issuer data and filings for ${ticker} (${meta.name}) inside the Saylor Index Protocol.`
      : "Dynamic per-equity research inside the Saylor Index Protocol.",
  });

  const [quotes, setQuotes] = useState<YahooQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState("overview");

  const [brief, setBrief] = useState("");
  const [briefMeta, setBriefMeta] = useState<{ generatedAt?: string; cached?: boolean; stale?: boolean }>({});
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [strat, setStrat] = useState<StrategyData | null>(null);
  const [stratLoading, setStratLoading] = useState(false);
  const [stratError, setStratError] = useState<string | null>(null);

  useEffect(() => {
    if (!meta) return;
    let alive = true;
    const load = async () => {
      if (alive) setNow(new Date());
      try {
        const q = await fetchQuotes(SIP_INDEX_Y_SYMBOLS);
        if (alive) setQuotes(q);
      } catch { /* swallow */ }
      finally { if (alive) setLoading(false); }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [meta]);

  const snap = useMemo(
    () => computeSipIndexFromInception(quotes, SIP_INDEX_INCEPTION_BASELINE),
    [quotes],
  );

  const focus = snap.contributions.find((c) => c.ticker === ticker);
  const price = focus?.price ?? null;
  const pct24 = focus?.changePct ?? 0;
  const pos = pct24 >= 0;
  const incepPct = sipTickerInceptionPct(ticker, price);
  const incepUp = incepPct >= 0;
  const baseline = SIP_INDEX_INCEPTION_BASELINE[ticker];
  const score = sipConstituentSentimentScore(incepPct, pct24);
  const sentiment = sipSentimentLabel(score);

  const fetchBrief = async (force = false) => {
    setBriefLoading(true); setBriefError(null);
    try {
      const { data, error } = await supabase.functions.invoke("equity-brief-daily", {
        body: {
          ticker,
          force,
          snapshot: {
            value: snap.value,
            changePct: snap.changePct,
            contributions: snap.contributions.map((c) => ({
              ticker: c.ticker, name: c.name, price: c.price, changePct: c.changePct,
            })),
          },
        },
      });
      if (error) throw error;
      const payload = data as { brief?: string; generatedAt?: string; cached?: boolean; stale?: boolean };
      setBrief((payload?.brief ?? "").trim());
      setBriefMeta({ generatedAt: payload?.generatedAt, cached: payload?.cached, stale: payload?.stale });
    } catch (e) {
      setBriefError(e instanceof Error ? e.message : "Failed to load report");
    } finally { setBriefLoading(false); }
  };


  const fetchStrategy = async () => {
    if (ticker === "BTC") return;
    setStratLoading(true); setStratError(null);
    try {
      const { data, error } = await supabase.functions.invoke("strategy-com-data", { body: { ticker } });
      if (error) throw error;
      setStrat(data as StrategyData);
    } catch (e) {
      setStratError(e instanceof Error ? e.message : "Failed to load issuer data");
    } finally { setStratLoading(false); }
  };

  useEffect(() => {
    if (!meta) return;
    if (tab === "brief" && !brief && !briefLoading) fetchBrief();
    if (tab === "issuer" && !strat && !stratLoading && ticker !== "BTC") fetchStrategy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, meta]);

  if (!meta) {
    return embedded ? null : <Navigate to="/cipx-index" replace />;
  }

  const desc = DESCRIPTIONS[ticker] ?? { line1: meta.name, line2: "", blurb: "" };

  return (
    <div className={embedded ? "" : "min-h-screen bg-background"}>
      {!embedded && <Navbar />}
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden border-b border-border bg-background">

          <div className={`relative mx-auto max-w-7xl px-4 pb-10 sm:px-6 sm:pb-14 ${embedded ? "pt-28 sm:pt-32" : "pt-2 sm:pt-3"}`}>
            {headerExtra && <div className="mb-6">{headerExtra}</div>}
            <motion.div
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center"
            >
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  <Activity className="h-3.5 w-3.5" />
                  CIP Equity Research
                  {inBasket && (
                    <Badge variant="outline" className="ml-1 border-primary/40 text-[10px] text-primary">
                      CIP Constituent · 16.67%
                    </Badge>
                  )}
                </div>
                <h1 className="mt-3 flex flex-wrap items-baseline gap-3 text-4xl font-bold leading-tight text-foreground sm:text-5xl">
                  <span className="notranslate">{ticker}</span>
                  <span className="text-base font-medium text-muted-foreground sm:text-lg">
                    {desc.line1} · {desc.line2}
                  </span>
                </h1>
                <p className="mt-4 max-w-xl text-base text-muted-foreground">
                  {desc.blurb || meta.name}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button asChild size="lg" className="gap-2">
                    <Link to="/cipx-index"><BarChart3 className="h-4 w-4" /> CIPX Index</Link>
                  </Button>
                  <Button asChild size="lg" variant="outline" className="gap-2">
                    <Link to={`/analyst/new?symbol=${ticker}`}>
                      <CandlestickChart className="h-4 w-4" /> Open in Analyst <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Live ticker card */}
              <Card className="border-border/60 bg-card/80 backdrop-blur">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {ticker} · live
                    </span>
                    <Badge variant="outline" className={`text-[10px] font-semibold ${
                      sentiment.tone === "bull" ? "border-emerald-500/40 text-emerald-500"
                        : sentiment.tone === "bear" ? "border-red-500/40 text-red-500"
                          : "border-border text-muted-foreground"}`}>
                      <Sparkles className="mr-1 h-3 w-3" />{sentiment.label}
                    </Badge>
                  </div>
                  <div className="mt-3 flex items-baseline gap-3">
                    <span className="text-5xl font-bold tabular-nums text-foreground notranslate">
                      {loading || price == null ? "—" : `$${fmt(price)}`}
                    </span>
                    <span className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${pos ? "text-emerald-500" : "text-red-500"}`}>
                      {pos ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                      {pos ? "+" : ""}{fmt(pct24)}%
                      <Badge variant="outline" className="ml-1 border-border/60 px-1.5 py-0 text-[9px] uppercase tracking-wider text-muted-foreground">24H</Badge>
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })} · {meta.exchange}
                  </div>

                  {inBasket && baseline && (
                    <div className="mt-3 flex items-center justify-between rounded-md border border-border/60 bg-background/40 px-3 py-2">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Since CIP Inception</span>
                        <span className="text-[10px] text-muted-foreground">
                          {SIP_INDEX_INCEPTION_LABEL} · base ${fmt(baseline)}
                        </span>
                      </div>
                      <div className={`flex items-center gap-1 text-sm font-semibold tabular-nums ${incepUp ? "text-emerald-500" : "text-red-500"}`}>
                        {incepUp ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                        {incepUp ? "+" : ""}{fmt(incepPct)}%
                      </div>
                    </div>
                  )}

                  <div className="mt-5">
                    <SipSentimentGauge snap={snap} size="sm" hideIndicator loading={loading} />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* TABS */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          {tabsBarExtra && (
            <div className="mb-6 space-y-4">
              <SipEquityLiveRow />
              {tabsBarExtra}
            </div>
          )}
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-muted/40 p-1 sm:w-auto">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="chart">Live Chart</TabsTrigger>
                <TabsTrigger value="ledger">CIP Ledger</TabsTrigger>
                <TabsTrigger value="sentiment">Sentiment</TabsTrigger>
                <TabsTrigger value="brief">AI Brief</TabsTrigger>
                <TabsTrigger value="capital">Capital Structure</TabsTrigger>
                <TabsTrigger value="risk">Risk Profile</TabsTrigger>
                {ticker !== "BTC" && <TabsTrigger value="issuer">Issuer Data</TabsTrigger>}
                <TabsTrigger value="filings">Filings</TabsTrigger>
                <TabsTrigger value="news">News</TabsTrigger>
                <TabsTrigger value="apps">Data Apps</TabsTrigger>
              </TabsList>
              <ShareButtons ticker={ticker} />
            </div>

            {/* OVERVIEW */}
            <TabsContent value="overview" className="mt-6 space-y-6">
              {!tabsBarExtra && <SipEquityLiveRow />}


              <SipIndexInceptionChart />


              <Card className="border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                    Sentiment composite
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ConstituentSentimentBar
                    changePct24h={pct24}
                    inceptionPct={incepPct}
                    size="md"
                    caption={`60% inception (${incepUp ? "+" : ""}${fmt(incepPct)}%) + 40% 24h (${pos ? "+" : ""}${fmt(pct24)}%) → ${score}/100 · ${sentiment.label}`}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* CHART */}
            <TabsContent value="chart" className="mt-6">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <TradingViewWidget symbol={meta.tvSymbol} height={620} />
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                Live TradingView Advanced Chart · {meta.exchange}:{ticker}
              </p>
            </TabsContent>

            {/* CIP LEDGER */}
            <TabsContent value="ledger" className="mt-6">
              <SipLedger embedded initialTicker={ticker as "MSTR" | "STRC" | "STRD" | "STRK" | "STRF" | "BTC"} />
            </TabsContent>

            {/* SENTIMENT */}
            <TabsContent value="sentiment" className="mt-6 space-y-6">
              <Card className="border-border/60">
                <CardContent className="pt-6">
                  <SipSentimentGauge snap={snap} size="md" loading={loading} />
                </CardContent>
              </Card>
              <Card className="border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                    {ticker} composite slider
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ConstituentSentimentBar
                    changePct24h={pct24}
                    inceptionPct={incepPct}
                    size="md"
                    caption={`Composite reference: 60% inception + 40% 24h, clamped ±20%, mapped 0–100.`}
                  />
                </CardContent>
              </Card>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button asChild variant="outline" className="justify-between">
                  <Link to="/sentiment"><span className="flex items-center gap-2"><Activity className="h-4 w-4" /> Open CIP Sentiment</span><ArrowUpRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild variant="outline" className="justify-between">
                  <Link to="/sip-voting"><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Signed Live Votes</span><ArrowUpRight className="h-4 w-4" /></Link>
                </Button>
              </div>
            </TabsContent>

            {/* AI BRIEF */}
            <TabsContent value="brief" className="mt-6">
              <BriefView
                ticker={ticker}
                brief={brief}
                loading={briefLoading}
                error={briefError}
                meta={briefMeta}
                onRefresh={() => fetchBrief(true)}
              />
            </TabsContent>

            {/* SECURITY ANALYTICS */}
            <TabsContent value="capital" className="mt-6">
              <SecurityAnalyticsPanel
                mode="capital"
                ticker={ticker}
                livePrice={price}
                liveBtcPrice={snap.contributions.find((c) => c.ticker === "BTC")?.price ?? null}
              />
            </TabsContent>
            <TabsContent value="risk" className="mt-6">
              <SecurityAnalyticsPanel
                mode="risk"
                ticker={ticker}
                livePrice={price}
                liveBtcPrice={snap.contributions.find((c) => c.ticker === "BTC")?.price ?? null}
              />
            </TabsContent>

            {/* ISSUER DATA */}
            {ticker !== "BTC" && (
              <TabsContent value="issuer" className="mt-6">
                <Card className="border-border/60">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                      Strategy.com — issuer KPIs
                    </CardTitle>
                    <div className="flex items-center gap-2">
                      {strat?.sourceUrl && (
                        <a href={strat.sourceUrl} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[10px] font-medium text-primary hover:underline">
                          Source <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <Button size="sm" variant="outline" onClick={fetchStrategy} disabled={stratLoading} className="h-7 gap-1.5">
                        <RefreshCw className={`h-3 w-3 ${stratLoading ? "animate-spin" : ""}`} /> Refresh
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {stratLoading && !strat ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                        {Array.from({ length: 8 }).map((_, i) => (
                          <div key={i} className="h-16 animate-pulse rounded-md border border-border bg-muted/40" />
                        ))}
                      </div>
                    ) : stratError ? (
                      <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{stratError}</div>
                    ) : strat ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                        {strat.kpis.map((k, i) => <KpiTile key={`${k.label}-${i}`} kpi={k} />)}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </TabsContent>
            )}

            {/* FILINGS */}
            <TabsContent value="filings" className="mt-6 space-y-4">
              <SipFilings embedded initialEquity={ticker === "BTC" ? "all" : ticker} />
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild size="sm" variant="outline">
                  <Link to="/sip-filings"><span className="flex items-center gap-2"><FileText className="h-4 w-4" /> Open full CIP Filings</span><ArrowUpRight className="ml-2 h-4 w-4" /></Link>
                </Button>
                {ticker !== "BTC" && (
                  <Button asChild size="sm" variant="outline">
                    <a href={`https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${ticker}&type=&dateb=&owner=include&count=40`} target="_blank" rel="noopener noreferrer">
                      <span className="flex items-center gap-2"><ExternalLink className="h-4 w-4" /> SEC EDGAR · {ticker}</span><ArrowUpRight className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>
            </TabsContent>


            {/* NEWS */}
            <TabsContent value="news" className="mt-6">
              <TickerNewsFeed ticker={ticker} />
            </TabsContent>

            {/* DATA APPS */}
            <TabsContent value="apps" className="mt-6">
              <div className="mb-4 max-w-2xl">
                <h3 className="text-lg font-semibold text-foreground">Run any CIP app against {ticker}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Each card hands {ticker} off to a dedicated data app — analyst, sentiment, filings, research and more.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {APP_LINKS.map((a) => (
                  <Link
                    key={a.path}
                    to={a.path}
                    className={`group relative flex min-h-[140px] flex-col justify-between rounded-2xl border border-border bg-gradient-to-br ${a.tone} p-4 transition-all hover:border-primary/40 hover:shadow-[0_0_0_1px_color-mix(in srgb, var(--primary) 20%, transparent)]`}
                  >
                    <div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-background/80 text-foreground backdrop-blur">
                        <a.icon className="h-5 w-5" />
                      </div>
                      <div className="mt-3 text-sm font-semibold text-foreground">{a.label}</div>
                      <p className="mt-1 text-xs text-muted-foreground">{a.desc(ticker)}</p>
                    </div>
                    <ArrowUpRight className="absolute bottom-2 right-2 h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </section>
      </main>
    </div>
  );
};

function ShareButtons({ ticker }: { ticker: string }) {
  const url = typeof window !== "undefined" ? window.location.href : "";
  const text = `${ticker} research on Saylor Index Protocol (CIP)`;
  const enc = encodeURIComponent;
  const links = [
    {
      label: "Share on X",
      href: `https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(text)}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
          <path d="M18.244 2H21l-6.52 7.45L22 22h-6.797l-5.32-6.957L3.8 22H1.04l6.974-7.97L1.5 2h6.94l4.81 6.36L18.244 2zm-2.38 18.4h1.88L7.24 3.5H5.22l10.643 16.9z" />
        </svg>
      ),
    },
    {
      label: "Share on LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
          <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.61 0 4.28 2.38 4.28 5.47v6.27zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.23 0H1.77C.79 0 0 .78 0 1.74v20.52C0 23.22.79 24 1.77 24h20.46c.98 0 1.77-.78 1.77-1.74V1.74C24 .78 23.21 0 22.23 0z" />
        </svg>
      ),
    },
    {
      label: "Share on Telegram",
      href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
      icon: (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
          <path d="M9.78 15.27 9.6 19.1c.42 0 .6-.18.82-.4l1.97-1.88 4.08 2.99c.75.41 1.28.2 1.48-.69l2.68-12.57c.26-1.13-.41-1.57-1.14-1.3L3.18 9.93c-1.1.43-1.08 1.05-.19 1.33l4.27 1.33L17.16 6.7c.46-.3.88-.13.54.17" />
        </svg>
      ),
    },
  ];
  return (
    <div className="flex items-center gap-1.5 sm:ml-auto">
      <span className="hidden text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground sm:inline">
        Share
      </span>
      {links.map((l) => (
        <a
          key={l.label}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={l.label}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          {l.icon}
        </a>
      ))}
    </div>
  );
}

export default SipEquity;

const EQUITY_LIVE_TICKERS = ["MSTR", "STRC", "STRD", "STRK", "STRF"] as const;
const EQUITY_LIVE_RING: Record<(typeof EQUITY_LIVE_TICKERS)[number], string> = {
  MSTR: "border-emerald-500/60 shadow-[0_0_0_1px_hsl(160_84%_39%/0.35),0_0_24px_-4px_hsl(160_84%_39%/0.45)]",
  STRC: "border-sky-500/60 shadow-[0_0_0_1px_hsl(199_89%_48%/0.35),0_0_24px_-4px_hsl(199_89%_48%/0.45)]",
  STRD: "border-fuchsia-500/60 shadow-[0_0_0_1px_hsl(292_84%_61%/0.35),0_0_24px_-4px_hsl(292_84%_61%/0.45)]",
  STRK: "border-pink-500/60 shadow-[0_0_0_1px_hsl(330_81%_60%/0.35),0_0_24px_-4px_hsl(330_81%_60%/0.45)]",
  STRF: "border-emerald-400/60 shadow-[0_0_0_1px_hsl(152_76%_52%/0.35),0_0_24px_-4px_hsl(152_76%_52%/0.45)]",
};

function SipEquityLiveRow() {
  const liveCards = useSipStatCards({ allTickers: true });
  return (
    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-5">
      {EQUITY_LIVE_TICKERS.map((t) => {
        const c = liveCards.find((x) => x.id === `${t.toLowerCase()}-price`);
        const up = c?.subUp === true;
        const down = c?.subUp === false;
        return (
          <Card key={t} className={cn("bg-card/80 border", EQUITY_LIVE_RING[t])}>
            <CardContent className="p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <LineChart className="h-3 w-3" />
                <span className="notranslate">{t}</span> · Live
              </div>
              <div className="mt-1">
                <div className="text-xl font-bold tabular-nums text-foreground notranslate truncate">
                  {c?.value ?? "—"}
                </div>
                {c?.sub && (
                  <div
                    className={cn(
                      "mt-0.5 flex items-center gap-1 text-[11px] font-medium tabular-nums",
                      up ? "text-emerald-500" : down ? "text-red-500" : "text-muted-foreground",
                    )}
                  >
                    {up && <TrendingUp className="h-3 w-3" />}
                    {down && <TrendingDown className="h-3 w-3" />}
                    <span className="truncate">{c.sub}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

