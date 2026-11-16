// @ts-nocheck — imported SIP code, kept close to the source project.
// Shared app shortcuts list used by the Dashboard widget and the Apps page.
// Order: matches the left sidebar (Dashboard, SIP Index, SIP Wallet, SIP Token, …),
// then the remaining apps that don't appear in the left menu.
import {
  Wallet, BarChart3, Coins, Brain, FlaskConical, Library, Newspaper,
  Activity, Target, Clapperboard, Users, CandlestickChart, Bitcoin,
  CreditCard, ArrowLeftRight, Receipt, Code2, FileCode, Crown, BookOpen,
  Gauge, Layers, LayoutGrid, FileText, Vote, GitCompare, Scale,
} from "lucide-react";

import type { ComponentType } from "react";
import WizardHatIcon from "@/sip/components/icons/WizardHatIcon";

export type AppShortcut = {
  path: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  tone: string;
  /** Short blurb shown on the favorites feature cards. */
  description: string;
  /** CTA verb used on the favorite card button: `${cta} ${label}`. */
  cta?: string;
  /** If true, `path` is an absolute URL opened in a new tab. */
  external?: boolean;
};


export const SHORTCUTS: AppShortcut[] = [
  // ── Dashboard first ──
  { path: "/dashboard", label: "Dashboard", icon: Gauge, tone: "from-slate-500/30 to-zinc-500/10", description: "Your portfolio, markets and shortcuts in one view.", cta: "Open" },
  // Hidden from the /apps grid (filtered in Apps.tsx) but listed here so the
  // page itself gets a Refresh / In Header / Unpin toggle in PageRefreshBar.
  { path: "/apps", label: "SIP Apps", icon: LayoutGrid, tone: "from-indigo-500/30 to-blue-500/10", description: "Every SIP workspace shortcut in one searchable grid.", cta: "Open" },


  // ── SIP apps, alphabetical ──
  { path: "/analyst", label: "SIP Analyst", icon: Brain, tone: "from-sky-500/30 to-cyan-500/10", description: "Live charts + AI research on BTC, MSTR and the SIP basket.", cta: "Open" },
  { path: "/docs/api", label: "SIP API", icon: Code2, tone: "from-zinc-500/30 to-slate-500/10", description: "Developer API for SIP data and research endpoints.", cta: "View" },
  { path: "/market-data", label: "SIP Data", icon: CandlestickChart, tone: "from-emerald-500/30 to-lime-500/10", description: "Pro charts and watchlists across crypto, equities and macro.", cta: "Open" },
  { path: "/sip-filings", label: "SIP Filings", icon: FileText, tone: "from-slate-500/30 to-zinc-500/10", description: "SEC EDGAR filings explorer for Strategy Inc. and the SIP equity stack.", cta: "Open" },
  { path: "/sip-grid", label: "SIP Grid", icon: Layers, tone: "from-indigo-500/30 to-blue-500/10", description: "Grid view of all SIP research apps and surfaces.", cta: "Open" },
  { path: "/sip-index", label: "SIP Index", icon: BarChart3, tone: "from-blue-500/30 to-sky-500/10", description: "Live composition and performance of the SIP basket.", cta: "View" },
  { path: "/sip-ledger", label: "SIP Ledger", icon: Receipt, tone: "from-emerald-500/30 to-teal-500/10", description: "On-chain SIP ledger transactions and activity.", cta: "Open" },
  { path: "/sip-live", label: "SIP Live", icon: Activity, tone: "from-rose-500/30 to-pink-500/10", description: "Live SIP signal feed and on-chain activity.", cta: "Open" },
  { path: "/media", label: "SIP Media", icon: Clapperboard, tone: "from-pink-500/30 to-rose-500/10", description: "Curated videos, talks and clips across the SIP universe.", cta: "Watch" },
  { path: "/wallet", label: "SIP MetaMask", icon: Wallet, tone: "from-orange-500/30 to-amber-500/10", description: "MetaMask analytics: EVM balances, tokens and on-chain activity.", cta: "Open" },
  { path: "/oracle", label: "SIP Oracle", icon: WizardHatIcon, tone: "from-indigo-500/30 to-blue-500/10", description: "Saylor Index Protocol oracle calculator and signals.", cta: "Open" },
  { path: "/sip-protocols", label: "SIP Protocols", icon: Newspaper, tone: "from-rose-500/30 to-orange-500/10", description: "Real-time news intelligence across crypto and macro.", cta: "Open" },
  { path: "/sip-repository", label: "SIP Repository", icon: Library, tone: "from-emerald-500/30 to-teal-500/10", description: "Saved research reports and references.", cta: "Browse" },
  { path: "/research", label: "SIP Research", icon: FlaskConical, tone: "from-violet-500/30 to-fuchsia-500/10", description: "Deep research workflows powered by AI agents.", cta: "Open" },
  { path: "/sentiment", label: "SIP Sentiment", icon: Activity, tone: "from-amber-500/30 to-yellow-500/10", description: "Daily refreshed reports on every constituent of the SIP Index.", cta: "View" },
  { path: "/sip-signals", label: "SIP Signals", icon: Users, tone: "from-teal-500/30 to-cyan-500/10", description: "Live Bitcoin, Saylor, Strategy and $MSTR signal feed.", cta: "Open" },
  { path: "/sip-stack", label: "SIP Stack", icon: Layers, tone: "from-indigo-500/30 to-blue-500/10", description: "Multi-tab research workspace across every SIP constituent.", cta: "Open" },
  { path: "/sip-token", label: "SIP Token", icon: Coins, tone: "from-cyan-500/30 to-sky-500/10", description: "Tokenomics, contract details and market data for $SIP.", cta: "View" },
  { path: "/sip-voting", label: "SIP Voting", icon: Vote, tone: "from-teal-500/30 to-cyan-500/10", description: "Live signed sentiment votes from the SIP community.", cta: "Open" },
  { path: "/SIP-Index-Comparison", label: "SIP Index Comparison", icon: GitCompare, tone: "from-blue-500/30 to-indigo-500/10", description: "Compare the Saylor Index Protocol vs S&P Bitcoin Index and other institutional benchmarks.", cta: "Open" },
  { path: "/comparison/bitcoin-indices", label: "SIP vs CF Benchmarks", icon: Scale, tone: "from-sky-500/30 to-cyan-500/10", description: "How the SIP is calculated vs CF Bitcoin Real-Time Index and other Bitcoin benchmarks.", cta: "Open" },
  { path: "/whitepaper", label: "SIP Whitepaper", icon: BookOpen, tone: "from-slate-500/30 to-zinc-500/10", description: "The full Saylor Index Protocol whitepaper.", cta: "Read" },

  // ── Buy $SIP at the bottom of the SIP section ──
  { path: "/buy-sip", label: "Buy $SIP", icon: Coins, tone: "from-cyan-500/30 to-sky-500/10", description: "Checkout flow to purchase $SIP tokens.", cta: "Buy" },

  // ── Remaining apps (not in the left menu) ──
  { path: "/polymarket", label: "Polymarket", icon: Target, tone: "from-fuchsia-500/30 to-pink-500/10", description: "Bitcoin-related prediction markets from Polymarket.", cta: "Open" },
  { path: "/kalshi", label: "Kalshi", icon: Target, tone: "from-emerald-500/30 to-teal-500/10", description: "CFTC-regulated event markets: BTC price, Fed decisions, macro & equities.", cta: "Open" },
  { path: "/buy", label: "Buy $SIP", icon: Coins, tone: "from-cyan-500/30 to-sky-500/10", description: "Purchase $SIP tokens directly from the protocol.", cta: "Buy" },
  { path: "/buy-btc", label: "Buy $BTC", icon: Bitcoin, tone: "from-amber-500/30 to-orange-500/10", description: "On-ramp into Bitcoin with card or bank transfer.", cta: "Buy" },
  { path: "/trade?tab=buy", label: "Buy Crypto", icon: CreditCard, tone: "from-lime-500/30 to-emerald-500/10", description: "Buy major cryptocurrencies with fiat in seconds.", cta: "Buy" },
  { path: "/trade?tab=sell", label: "Sell Crypto", icon: CreditCard, tone: "from-rose-500/30 to-pink-500/10", description: "Cash out crypto holdings to fiat.", cta: "Sell" },
  { path: "/trade?tab=swap", label: "Swap Crypto", icon: ArrowLeftRight, tone: "from-orange-500/30 to-amber-500/10", description: "Swap between hundreds of crypto assets.", cta: "Swap" },
  { path: "/trade?tab=defi", label: "DeFi", icon: ArrowLeftRight, tone: "from-violet-500/30 to-indigo-500/10", description: "Cross-chain DeFi swaps and routing.", cta: "Open" },
  { path: "/saylor-signal-feed-api", label: "Saylor Signal Feed API", icon: FileCode, tone: "from-orange-500/30 to-amber-500/10", description: "Plug the live Saylor Signal Feed into Claude, Cursor or ChatGPT as an MCP tool.", cta: "Open" },
  { path: "https://sip.w3ai.io/docs/mcp-architecture", external: true, label: "MCP Docs", icon: FileCode, tone: "from-zinc-500/30 to-slate-500/10", description: "Model Context Protocol integration docs.", cta: "Read" },
  { path: "/saylor-2028", label: "Saylor 2028", icon: Crown, tone: "from-yellow-500/30 to-amber-500/10", description: "Cast your vote in the Saylor 2028 community campaign.", cta: "Open" },
];

