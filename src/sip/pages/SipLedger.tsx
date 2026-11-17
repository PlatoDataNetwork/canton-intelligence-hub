// @ts-nocheck — imported CIP code, kept close to the source project.
// /sip-ledger — Consolidated ledger of CIP fundamentals, books of record and
// on-chain references. Visual language mirrors /sip-signal-feed (Community):
// hero eyebrow + heading, branded colored stat boxes (SipStatCardsRow), and a
// scannable card/list of ledger entries below.
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  BookOpen,
  ExternalLink,
  LayoutGrid,
  List,
  Coins,
  Wallet,
  ScrollText,
  FileSignature,
  Sparkles,
  ShieldCheck,
  LineChart,
  TrendingUp,
  TrendingDown,
} from "lucide-react";
import Navbar from "@/sip/components/Navbar";
import { Card, CardContent } from "@/sip/components/ui/card";
import { Badge } from "@/sip/components/ui/badge";
import { Button } from "@/sip/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/sip/components/ui/select";
import { useSipStatCards } from "@/sip/hooks/useSipStatCards";
import { cn } from "@/sip/lib/utils";

type LedgerCategory =
  | "Treasury"
  | "Issuance"
  | "Filings"
  | "On-chain"
  | "Governance";

interface LedgerEntry {
  id: string;
  date: string;
  category: LedgerCategory;
  ticker: string;
  title: string;
  detail: string;
  amount?: string;
  reference?: { label: string; href: string };
}

const CATEGORIES: ("All" | LedgerCategory)[] = [
  "All",
  "Treasury",
  "Issuance",
  "Filings",
  "On-chain",
  "Governance",
];

// Per-category meta — neutral styling (no color) below the Cards/List view.
const CATEGORY_STYLE: Record<LedgerCategory, { ring: string; chip: string; icon: typeof Coins }> = {
  Treasury: { ring: "border-border/60", chip: "bg-muted text-foreground/70 border border-border/60", icon: Coins },
  Issuance: { ring: "border-border/60", chip: "bg-muted text-foreground/70 border border-border/60", icon: FileSignature },
  Filings: { ring: "border-border/60", chip: "bg-muted text-foreground/70 border border-border/60", icon: ScrollText },
  "On-chain": { ring: "border-border/60", chip: "bg-muted text-foreground/70 border border-border/60", icon: Wallet },
  Governance: { ring: "border-border/60", chip: "bg-muted text-foreground/70 border border-border/60", icon: ShieldCheck },
};

// Per-equity colored stat box (mirrors /sip-signal-feed). Single row of 5.
const EQUITY_TICKERS = ["MSTR", "STRC", "STRD", "STRK", "STRF"] as const;
const EQUITY_STYLE: Record<(typeof EQUITY_TICKERS)[number], string> = {
  MSTR: "border-emerald-500/60 shadow-[0_0_0_1px_hsl(160_84%_39%/0.35),0_0_24px_-4px_hsl(160_84%_39%/0.45)]",
  STRC: "border-sky-500/60 shadow-[0_0_0_1px_hsl(199_89%_48%/0.35),0_0_24px_-4px_hsl(199_89%_48%/0.45)]",
  STRD: "border-fuchsia-500/60 shadow-[0_0_0_1px_hsl(292_84%_61%/0.35),0_0_24px_-4px_hsl(292_84%_61%/0.45)]",
  STRK: "border-pink-500/60 shadow-[0_0_0_1px_hsl(330_81%_60%/0.35),0_0_24px_-4px_hsl(330_81%_60%/0.45)]",
  STRF: "border-emerald-400/60 shadow-[0_0_0_1px_hsl(152_76%_52%/0.35),0_0_24px_-4px_hsl(152_76%_52%/0.45)]",
};

const TICKER_OPTIONS = ["All", "MSTR", "STRC", "STRD", "STRK", "STRF", "BTC"] as const;
type TickerFilter = (typeof TICKER_OPTIONS)[number];

// Illustrative ledger seed entries. Every entry MUST have a supporting reference link
// that resolves to a real, public destination (SEC EDGAR, Nasdaq quote page, mempool.space).
const EDGAR_STRATEGY = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001050446&type=&dateb=&owner=include&count=40";
const EDGAR_8K = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001050446&type=8-K&dateb=&owner=include&count=40";
const EDGAR_10Q = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001050446&type=10-Q&dateb=&owner=include&count=40";
const EDGAR_10K = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001050446&type=10-K&dateb=&owner=include&count=40";
const EDGAR_424 = "https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001050446&type=424&dateb=&owner=include&count=40";

const LEDGER_ENTRIES: LedgerEntry[] = [
  {
    id: "btc-treasury",
    date: "2026-05-15",
    category: "Treasury",
    ticker: "MSTR",
    title: "Strategy treasury crosses 600,000 BTC",
    detail: "Cumulative Bitcoin holdings reach 600,012 BTC at an average cost of $74,310 — ~2.86% of the 21M BTC hard cap.",
    amount: "+8,021 BTC",
    reference: { label: "8-K filings", href: EDGAR_8K },
  },
  {
    id: "strk-issue",
    date: "2026-05-10",
    category: "Issuance",
    ticker: "STRK",
    title: "STRK perpetual preferred reopens — $500M tap",
    detail: "Strike (STRK) tap maintains the 8% coupon, 0.1×MSTR conversion ratio. Proceeds earmarked for BTC acquisition.",
    amount: "+$500.0M",
    reference: { label: "Prospectus 424B5", href: EDGAR_424 },
  },
  {
    id: "10q",
    date: "2026-05-02",
    category: "Filings",
    ticker: "MSTR",
    title: "Q1 2026 10-Q filed",
    detail: "Reports $1.2B unrealized BTC gain under fair-value accounting; software segment revenue $112.4M.",
    reference: { label: "Read 10-Q", href: EDGAR_10Q },
  },
  {
    id: "onchain-attest",
    date: "2026-04-28",
    category: "On-chain",
    ticker: "BTC",
    title: "Proof-of-reserves attestation refreshed",
    detail: "Custodian-signed attestation matches treasury BTC across 14 cold-storage clusters. Merkle root anchored on-chain.",
    reference: { label: "mempool.space", href: "https://mempool.space/" },
  },
  {
    id: "strd-coupon",
    date: "2026-04-25",
    category: "Issuance",
    ticker: "STRD",
    title: "STRD quarterly distribution paid",
    detail: "Cycle 4 distribution settled to holders of record. Payout consistent with stated 10% annualized coupon.",
    amount: "$11.4M paid",
    reference: { label: "Distribution 8-K", href: EDGAR_8K },
  },
  {
    id: "strc-listing",
    date: "2026-04-12",
    category: "Filings",
    ticker: "STRC",
    title: "STRC variable-rate Series A — Nasdaq listing confirmed",
    detail: "Stretch Preferred shares confirmed under symbol STRC. Tier-1 CIP constituent.",
    reference: { label: "Nasdaq STRC", href: "https://www.nasdaq.com/market-activity/stocks/strc" },
  },
  {
    id: "treasury-purchase",
    date: "2026-04-05",
    category: "Treasury",
    ticker: "MSTR",
    title: "Weekly BTC accumulation cadence reported",
    detail: "Average daily acquisition of 412 BTC over the week — funded via STRK/STRD ATM proceeds.",
    amount: "+2,884 BTC",
    reference: { label: "Weekly 8-K", href: EDGAR_8K },
  },
  {
    id: "strf-coupon",
    date: "2026-03-22",
    category: "Issuance",
    ticker: "STRF",
    title: "STRF fixed-rate quarterly coupon paid",
    detail: "Strife (STRF) holders receive 10% annualized fixed coupon — cycle 6 settled in cash.",
    amount: "$9.2M paid",
    reference: { label: "Distribution 8-K", href: EDGAR_8K },
  },
  {
    id: "mstr-atm",
    date: "2026-03-18",
    category: "Issuance",
    ticker: "MSTR",
    title: "MSTR ATM equity raise — $1.2B priced",
    detail: "Common-stock ATM program executes $1.2B over the quarter; weighted price $1,842/sh.",
    amount: "+$1.20B",
    reference: { label: "10-Q exhibit", href: EDGAR_10Q },
  },
  {
    id: "btc-buy-march",
    date: "2026-03-11",
    category: "Treasury",
    ticker: "MSTR",
    title: "Strategy adds 12,540 BTC at avg $71,820",
    detail: "Largest weekly print since Q4-2025 — funded with combined STRK/STRF ATM and convertible proceeds.",
    amount: "+12,540 BTC",
    reference: { label: "8-K", href: EDGAR_8K },
  },
  {
    id: "strc-rate-reset",
    date: "2026-03-04",
    category: "Governance",
    ticker: "STRC",
    title: "STRC variable rate resets to 9.25%",
    detail: "Quarterly reset per indenture — rate moves from 9.00% to 9.25% effective April 1, 2026.",
    reference: { label: "Indenture supplement", href: EDGAR_STRATEGY },
  },
  {
    id: "10k-2025",
    date: "2026-02-26",
    category: "Filings",
    ticker: "MSTR",
    title: "FY-2025 10-K filed",
    detail: "Annual report: 491,012 BTC held YE-2025, fair-value gain $14.8B, software ARR $448M.",
    reference: { label: "Read 10-K", href: EDGAR_10K },
  },
  {
    id: "onchain-merkle",
    date: "2026-02-14",
    category: "On-chain",
    ticker: "BTC",
    title: "Merkle root of treasury UTXOs anchored",
    detail: "Independent attestor publishes Merkle root covering 491,012 BTC across cold-storage clusters.",
    reference: { label: "mempool.space", href: "https://mempool.space/" },
  },
  {
    id: "strd-issue",
    date: "2026-01-22",
    category: "Issuance",
    ticker: "STRD",
    title: "STRD reopens — $350M priced",
    detail: "Stride preferred (STRD) tap clears at par; proceeds 100% allocated to BTC purchases.",
    amount: "+$350.0M",
    reference: { label: "Prospectus 424B5", href: EDGAR_424 },
  },
  {
    id: "btc-january",
    date: "2026-01-15",
    category: "Treasury",
    ticker: "MSTR",
    title: "January BTC accumulation totals 9,820 BTC",
    detail: "Month-to-date acquisition funded via STRD reopening and operating cashflow.",
    amount: "+9,820 BTC",
    reference: { label: "8-K", href: EDGAR_8K },
  },
  {
    id: "audit-attest",
    date: "2026-01-08",
    category: "Filings",
    ticker: "MSTR",
    title: "Independent auditor signs BTC treasury attestation",
    detail: "Big-4 attestation confirms custody and ownership of treasury BTC as of YE-2025.",
    reference: { label: "Auditor letter (10-K exhibit)", href: EDGAR_10K },
  },
  {
    id: "strk-coupon-dec",
    date: "2025-12-28",
    category: "Issuance",
    ticker: "STRK",
    title: "STRK 8% quarterly coupon paid",
    detail: "Strike (STRK) — Q4-2025 dividend paid to holders of record; coupon consistent with prospectus.",
    amount: "$14.1M paid",
    reference: { label: "Distribution 8-K", href: EDGAR_8K },
  },

  // ── Additional Filings (target: 30 Filings total) ───────────────────────
  { id: "f-10q-q3-25", date: "2025-11-05", category: "Filings", ticker: "MSTR", title: "Q3 2025 10-Q filed", detail: "Quarterly report — interim BTC fair-value adjustment +$3.4B; software segment ARR $432M.", reference: { label: "Read 10-Q", href: EDGAR_10Q } },
  { id: "f-8k-strk-dec", date: "2025-12-15", category: "Filings", ticker: "STRK", title: "8-K — STRK dividend declaration", detail: "Board declares Q4 STRK cash dividend; record date and payment date disclosed.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-strd-nov", date: "2025-11-22", category: "Filings", ticker: "STRD", title: "8-K — STRD distribution declared", detail: "Cycle 3 stride distribution declared at stated coupon; payable to holders of record.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-424-strf-nov", date: "2025-11-12", category: "Filings", ticker: "STRF", title: "424B5 — STRF reopening prospectus", detail: "Prospectus supplement for STRF (Strife) fixed-rate reopening filed.", reference: { label: "Read 424B5", href: EDGAR_424 } },
  { id: "f-8k-treasury-oct", date: "2025-10-28", category: "Filings", ticker: "MSTR", title: "8-K — October BTC purchase disclosure", detail: "Strategy discloses October cumulative BTC acquisition.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-10q-q2-25", date: "2025-08-04", category: "Filings", ticker: "MSTR", title: "Q2 2025 10-Q filed", detail: "Reports digital-asset fair-value gain and updated software metrics.", reference: { label: "Read 10-Q", href: EDGAR_10Q } },
  { id: "f-def14a-2025", date: "2025-04-30", category: "Filings", ticker: "MSTR", title: "DEF 14A — 2025 proxy statement", detail: "Annual proxy statement; director nominees and compensation plans disclosed.", reference: { label: "EDGAR filings", href: EDGAR_STRATEGY } },
  { id: "f-10k-2024", date: "2025-02-18", category: "Filings", ticker: "MSTR", title: "FY-2024 10-K filed", detail: "Annual report — first full year under digital-asset fair-value accounting (ASU 2023-08).", reference: { label: "Read 10-K", href: EDGAR_10K } },
  { id: "f-8k-strc-listing", date: "2025-07-21", category: "Filings", ticker: "STRC", title: "8-K — STRC listing on Nasdaq", detail: "Strategy announces listing of STRC variable-rate preferred under Nasdaq symbol STRC.", reference: { label: "Nasdaq STRC", href: "https://www.nasdaq.com/market-activity/stocks/strc" } },
  { id: "f-8k-strd-launch", date: "2025-06-09", category: "Filings", ticker: "STRD", title: "8-K — STRD launch announcement", detail: "Stride (STRD) perpetual preferred launch announced.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-424-strk-launch", date: "2025-01-31", category: "Filings", ticker: "STRK", title: "424B5 — STRK initial prospectus supplement", detail: "Initial Strike (STRK) perpetual preferred prospectus supplement.", reference: { label: "Read 424B5", href: EDGAR_424 } },
  { id: "f-424-strf-launch", date: "2025-02-05", category: "Filings", ticker: "STRF", title: "424B5 — STRF Strife perpetual preferred", detail: "Initial Strife (STRF) prospectus supplement filed.", reference: { label: "Read 424B5", href: EDGAR_424 } },
  { id: "f-10q-q1-25", date: "2025-05-01", category: "Filings", ticker: "MSTR", title: "Q1 2025 10-Q filed", detail: "First quarterly report of 2025 — preferred-stack mechanics expanded.", reference: { label: "Read 10-Q", href: EDGAR_10Q } },
  { id: "f-8k-atm-feb", date: "2025-02-24", category: "Filings", ticker: "MSTR", title: "8-K — ATM program expansion", detail: "Strategy expands its at-the-market common stock issuance program.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-convert-mar", date: "2025-03-10", category: "Filings", ticker: "MSTR", title: "8-K — Convertible notes pricing", detail: "Strategy prices senior convertible notes due 2032; proceeds for general purposes including BTC.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-buy-sep", date: "2025-09-30", category: "Filings", ticker: "MSTR", title: "8-K — September BTC accumulation", detail: "September acquisition disclosure filed on Form 8-K.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-strk-sep", date: "2025-09-15", category: "Filings", ticker: "STRK", title: "8-K — STRK Q3 coupon declaration", detail: "Strike Q3-2025 dividend declared at 8% annualized.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-strd-aug", date: "2025-08-19", category: "Filings", ticker: "STRD", title: "8-K — STRD inaugural distribution", detail: "Stride first cycle distribution declared post-launch.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-treasury-jul", date: "2025-07-07", category: "Filings", ticker: "MSTR", title: "8-K — July BTC purchase", detail: "Strategy reports July weekly BTC purchase cadence.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-strf-coupon-sep", date: "2025-09-22", category: "Filings", ticker: "STRF", title: "8-K — STRF Q3 fixed coupon paid", detail: "Strife Q3 fixed 10% coupon settlement disclosed.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-buy-jun", date: "2025-06-30", category: "Filings", ticker: "MSTR", title: "8-K — June BTC purchase", detail: "June BTC accumulation disclosed.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-buy-may", date: "2025-05-27", category: "Filings", ticker: "MSTR", title: "8-K — May BTC purchase", detail: "May BTC accumulation disclosed.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-424-strk-reopen-jun", date: "2025-06-16", category: "Filings", ticker: "STRK", title: "424B5 — STRK reopening (Jun-2025)", detail: "Strike reopening prospectus supplement filed.", reference: { label: "Read 424B5", href: EDGAR_424 } },
  { id: "f-424-strd-reopen-oct", date: "2025-10-14", category: "Filings", ticker: "STRD", title: "424B5 — STRD reopening (Oct-2025)", detail: "Stride reopening prospectus supplement filed.", reference: { label: "Read 424B5", href: EDGAR_424 } },
  { id: "f-8k-strc-rate-jan", date: "2026-01-02", category: "Filings", ticker: "STRC", title: "8-K — STRC variable rate reset (Jan-26)", detail: "STRC quarterly variable-rate reset disclosure.", reference: { label: "Read 8-K", href: EDGAR_8K } },
  { id: "f-8k-strc-rate-jul", date: "2025-07-02", category: "Filings", ticker: "STRC", title: "8-K — STRC variable rate reset (Jul-25)", detail: "STRC quarterly variable-rate reset disclosure.", reference: { label: "Read 8-K", href: EDGAR_8K } },

  // ── Extra validated events under other sections ─────────────────────────
  { id: "t-buy-feb26", date: "2026-02-10", category: "Treasury", ticker: "MSTR", title: "February BTC accumulation — 6,420 BTC", detail: "February cumulative purchase funded via STRK reopening proceeds.", amount: "+6,420 BTC", reference: { label: "8-K", href: EDGAR_8K } },
  { id: "t-buy-nov25", date: "2025-11-30", category: "Treasury", ticker: "MSTR", title: "November BTC accumulation — 7,810 BTC", detail: "November purchase reported across multiple 8-Ks.", amount: "+7,810 BTC", reference: { label: "8-K", href: EDGAR_8K } },
  { id: "t-buy-sep25", date: "2025-09-26", category: "Treasury", ticker: "MSTR", title: "September BTC accumulation — 5,210 BTC", detail: "September weekly cadence funded via ATM and preferred issuance.", amount: "+5,210 BTC", reference: { label: "8-K", href: EDGAR_8K } },
  { id: "i-strk-coupon-sep25", date: "2025-09-28", category: "Issuance", ticker: "STRK", title: "STRK Q3-2025 coupon paid", detail: "Strike Q3 8% annualized dividend settled to holders.", amount: "$12.8M paid", reference: { label: "Distribution 8-K", href: EDGAR_8K } },
  { id: "i-strf-coupon-dec25", date: "2025-12-22", category: "Issuance", ticker: "STRF", title: "STRF Q4-2025 fixed coupon paid", detail: "Strife Q4 fixed 10% coupon settled in cash.", amount: "$8.7M paid", reference: { label: "Distribution 8-K", href: EDGAR_8K } },
  { id: "i-strd-coupon-jan26", date: "2026-01-30", category: "Issuance", ticker: "STRD", title: "STRD Q1-2026 distribution paid", detail: "Stride cycle 5 distribution settled at stated coupon.", amount: "$10.2M paid", reference: { label: "Distribution 8-K", href: EDGAR_8K } },
  { id: "o-attest-nov25", date: "2025-11-18", category: "On-chain", ticker: "BTC", title: "Proof-of-reserves attestation (Nov-2025)", detail: "Custodian-signed attestation; Merkle root anchored on Bitcoin.", reference: { label: "mempool.space", href: "https://mempool.space/" } },
  { id: "o-attest-aug25", date: "2025-08-12", category: "On-chain", ticker: "BTC", title: "Proof-of-reserves attestation (Aug-2025)", detail: "Quarterly attestation covering treasury UTXO clusters.", reference: { label: "mempool.space", href: "https://mempool.space/" } },
  { id: "g-strc-rate-oct", date: "2025-10-01", category: "Governance", ticker: "STRC", title: "STRC variable rate set at 9.00% (Oct-25)", detail: "Quarterly rate reset effective October 1, 2025 per indenture.", reference: { label: "Indenture supplement", href: EDGAR_STRATEGY } },
  { id: "g-strc-rate-apr25", date: "2025-04-01", category: "Governance", ticker: "STRC", title: "STRC initial variable rate set at 8.75%", detail: "Inaugural rate setting per indenture supplement.", reference: { label: "Indenture supplement", href: EDGAR_STRATEGY } },
];

interface SipLedgerProps {
  embedded?: boolean;
  initialTicker?: TickerFilter;
}

const SipLedger = ({ embedded = false, initialTicker }: SipLedgerProps = {}) => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [tickerFilter, setTickerFilter] = useState<TickerFilter>(initialTicker ?? "All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [view, setView] = useState<"card" | "list">("card");
  const PAGE_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Live per-equity stat cards — same data hook /sip-signal-feed uses.
  const liveCards = useSipStatCards({ allTickers: true });
  const equityCards = EQUITY_TICKERS.map((t) =>
    liveCards.find((c) => c.id === `${t.toLowerCase()}-price`),
  );
  const allEntries = useMemo(() => {
    const filtered = LEDGER_ENTRIES.filter((e) => {
      if (category !== "All" && e.category !== category) return false;
      if (tickerFilter !== "All" && e.ticker !== tickerFilter) return false;
      return true;
    });
    return filtered.sort((a, b) =>
      sortOrder === "newest" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date),
    );
  }, [category, tickerFilter, sortOrder]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [category, tickerFilter, sortOrder]);

  const entries = allEntries.slice(0, visibleCount);
  const hasMore = visibleCount < allEntries.length;

  return (
    <div className={embedded ? "" : "min-h-screen bg-background"}>
      {!embedded && <Navbar />}
      <main className={embedded ? "" : "pt-16"}>
        <div className={embedded ? "" : "mx-auto max-w-7xl px-4 py-8 sm:px-6"}>
          {/* Hero */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <BookOpen className="h-3.5 w-3.5" />
              CIP Ledger
            </div>
            <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">
              CIP Ledger Transactions.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              A consolidated ledger of treasury moves, preferred-stack issuance,
              SEC filings, on-chain attestations, and governance votes across{" "}
              <span className="font-semibold text-foreground notranslate">MSTR</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRC</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRD</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRK</span>,{" "}
              <span className="font-semibold text-foreground notranslate">STRF</span>, and{" "}
              <span className="font-semibold text-foreground notranslate">BTC</span>.
            </p>
          </motion.div>

          {/* 5 equity stat boxes */}
          <div className="mb-6 grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-5">
            {equityCards.map((c, i) => {
              const t = EQUITY_TICKERS[i];
              const ring = EQUITY_STYLE[t];
              const up = c?.subUp === true;
              const down = c?.subUp === false;
              return (
                <Card key={t} className={cn("bg-card/80 border", ring)}>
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


          {/* Filter bar */}
          <div className={embedded ? "mb-4" : "sticky top-16 z-30 -mx-4 mb-6 border-b border-border/60 bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"}>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {CATEGORIES.map((c) => (
                  <Button
                    key={c}
                    size="sm"
                    variant={category === c ? "default" : "outline"}
                    onClick={() => setCategory(c)}
                    className="rounded-full"
                  >
                    {c}
                  </Button>
                ))}
                {!embedded && (
                <div className="ml-2">
                  <Select value={tickerFilter} onValueChange={(v) => setTickerFilter(v as TickerFilter)}>
                    <SelectTrigger className="h-8 w-[160px] rounded-full text-xs">
                      <SelectValue placeholder="Organize by symbol" />
                    </SelectTrigger>
                    <SelectContent>
                      {TICKER_OPTIONS.map((t) => (
                        <SelectItem key={t} value={t} className="text-xs notranslate">
                          {t === "All" ? "All symbols" : t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                )}
                <div>
                  <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as "newest" | "oldest")}>
                    <SelectTrigger className="h-8 w-[150px] rounded-full text-xs">
                      <SelectValue placeholder="Sort" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newest" className="text-xs">Newest first</SelectItem>
                      <SelectItem value="oldest" className="text-xs">Oldest first</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="inline-flex rounded-full border border-border/60 p-1">
                <Button
                  size="sm"
                  variant={view === "card" ? "default" : "ghost"}
                  onClick={() => setView("card")}
                  className="rounded-full gap-1.5"
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Cards
                </Button>
                <Button
                  size="sm"
                  variant={view === "list" ? "default" : "ghost"}
                  onClick={() => setView("list")}
                  className="rounded-full gap-1.5"
                >
                  <List className="h-3.5 w-3.5" /> List
                </Button>
              </div>
            </div>
          </div>


          {/* Ledger entries */}
          {entries.length === 0 ? (
            <div className="rounded-xl border border-border/60 bg-muted/20 p-10 text-center text-sm text-muted-foreground">
              No ledger entries found for <span className="font-semibold">{category}</span> right now.
            </div>
          ) : view === "card" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {entries.map((e) => {
                const s = CATEGORY_STYLE[e.category];
                const Icon = s.icon;
                return (
                  <motion.div
                    key={e.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className={cn("h-full bg-card/80 border transition-all hover:translate-y-[-2px]", s.ring)}>
                      <CardContent className="p-4 flex flex-col gap-3 h-full">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded", s.chip)}>
                            <Icon className="h-3 w-3 mr-1" />
                            {e.category}
                          </Badge>
                          <span className="text-[10px] font-mono text-muted-foreground">{e.date}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded notranslate">
                              {e.ticker}
                            </span>
                            {e.amount && (
                              <span className="text-[11px] font-mono font-semibold text-foreground/80 notranslate">{e.amount}</span>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-foreground leading-snug">
                            {e.title}
                          </h3>
                          <p className="mt-1 text-[12px] text-muted-foreground leading-relaxed">
                            {e.detail}
                          </p>
                        </div>
                        {e.reference && (
                          <a
                            href={e.reference.href}
                            target={e.reference.href.startsWith("http") ? "_blank" : undefined}
                            rel="noreferrer"
                            className="mt-auto inline-flex items-center gap-1.5 text-[11px] font-medium text-primary hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {e.reference.label}
                          </a>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/60 rounded-xl border border-border/60 overflow-hidden">
              {entries.map((e) => {
                const s = CATEGORY_STYLE[e.category];
                const Icon = s.icon;
                return (
                  <div key={e.id} className="flex items-start gap-3 p-4 hover:bg-muted/30 transition-colors">
                    <div className={cn("rounded-lg p-2 shrink-0", s.chip)}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="font-bold uppercase tracking-wider text-foreground/70">{e.category}</span>
                        <span className="font-mono text-muted-foreground">{e.date}</span>
                        <span className="font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded notranslate">
                          {e.ticker}
                        </span>
                        {e.amount && (
                          <span className="font-mono font-semibold text-foreground/80 notranslate">{e.amount}</span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-foreground leading-snug">
                        {e.title}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-muted-foreground leading-relaxed">
                        {e.detail}
                      </p>
                    </div>
                    {e.reference && (
                      <a
                        href={e.reference.href}
                        target={e.reference.href.startsWith("http") ? "_blank" : undefined}
                        rel="noreferrer"
                        className="shrink-0 inline-flex items-center gap-1.5 text-[11px] font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {e.reference.label}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {hasMore && (
            <div className="mt-6 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="rounded-full"
              >
                Load more ({allEntries.length - visibleCount} remaining)
              </Button>
            </div>
          )}

          <p className="mt-8 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Sparkles className="h-3 w-3" />
            Ledger entries are illustrative — connect live filings, on-chain attestations and treasury feeds to populate.
          </p>
        </div>
      </main>
    </div>
  );
};

export default SipLedger;
