import { Fragment, useEffect, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/site/PageHeader";
import { AnalystDesk } from "@/analyst-desk/AnalystDesk";
import { CipLink as Link } from "./link";
import { Activity, BookOpen, Layers, LayoutGrid, List, Scale, Workflow } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CIP, targetWeight } from "./cip";
import { CIP_CHART_ASSETS } from "./cipPresentation";
import { heldConstituents, screenedOutConstituents, useLiveCip, type LiveConstituent } from "./useLiveCip";
import CipIndexPanel from "./CipIndexPanel";
import { CipContribution, CipIndexCharts, CipReferenceChart } from "./CipIndexCharts";
import IndexDashboard from "./IndexDashboard";
import { useCipIndexFeed } from "./useCipIndexFeed";
import { FundamentalsTab, PerformanceTab } from "./IndexTabs";
import CipSensitivityPanel from "./CipSensitivityPanel";
import LiveHeroCard from "./LiveHeroCard";
import SixMonthBacktest from "./SixMonthBacktest";
import { ConstituentPricingOverlay } from "./ConstituentPricingOverlay";
import { CANDIDATES } from "@/research/cip-basket";
import { Link as AssetLink } from "@tanstack/react-router";
import { changeDirection } from "@/cip-compare/risk";


const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/** "Assets That Move the Index": every held constituent, live. */
function ConstituentGrid() {
  const [view, setView] = useState<"cards" | "list">("cards");
  const live = useLiveCip(15_000);
  const held = heldConstituents(live);
  const fmt = (n?: number | null) => n == null ? "—" : `$${n.toLocaleString("en-US", { maximumSignificantDigits: n < 1 ? 4 : 6 })}`;
  const chg = (n?: number | null) => n == null ? <span className="text-muted-foreground">—</span> : <span style={{ color: n >= 0 ? "#e6ff6a" : "#ef4444" }}>{n >= 0 ? "▲" : "▼"} {Math.abs(n).toFixed(2)}%</span>;
  return <section aria-label="Assets that move the Index">
    <p className="text-xs font-semibold text-primary">Constituents</p>
    <h2 className="mt-2 text-2xl font-bold sm:text-3xl">The {held.length ? `${held.length} ` : ""}Assets That Move the Index</h2>
    <p className="mt-3 text-sm text-muted-foreground">Live prices and weights, refreshed every 15 seconds. Canton Coin anchors 50%; eligible ecosystem tokens share the rest equally.</p>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted-foreground">{held.length} held assets · select an asset to explore its pricing</p><div role="group" aria-label="Asset view" className="flex gap-1 rounded-lg border border-border p-1"><Button size="sm" variant={view === "cards" ? "secondary" : "ghost"} aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid className="mr-2 h-4 w-4" />Card view</Button><Button size="sm" variant={view === "list" ? "secondary" : "ghost"} aria-pressed={view === "list"} onClick={() => setView("list")}><List className="mr-2 h-4 w-4" />List view</Button></div></div>
    {view === "list" && <div className="mt-6 overflow-x-auto rounded-xl border border-border"><table className="w-full min-w-[560px] text-left text-sm"><caption className="sr-only">Index constituent prices and weights</caption><thead className="border-b border-border bg-muted/30 text-xs text-muted-foreground"><tr>{["Asset", "Price", "24H change", "Weight"].map((label) => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{held.map((c) => <tr key={c.symbol} className="border-b border-border last:border-0 hover:bg-muted/30"><td className="px-4 py-3"><AssetLink to="/asset/$id" params={{ id: c.id ?? CANDIDATES.find((a) => a.symbol === c.symbol)?.id ?? c.symbol }} className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border text-[10px] font-bold text-primary">{c.symbol.slice(0, 4)}</span><span><span className="block font-semibold">{c.symbol}</span><span className="block text-xs text-muted-foreground">{c.name}</span></span></AssetLink></td><td className="px-4 py-3 tabular-nums">{fmt(c.price)}</td><td className="px-4 py-3 tabular-nums">{chg(c.change24h)}</td><td className="px-4 py-3 tabular-nums">{pct(c.weight ?? c.target ?? 0)}</td></tr>)}</tbody></table>{held.length === 0 && <p className="p-4 text-sm text-muted-foreground">Loading held assets…</p>}</div>}
    <div data-testid="constituent-cards" className={view === "cards" ? "mt-6 grid grid-cols-2 auto-rows-fr gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" : "hidden"}>
      {held.length === 0 && Array.from({ length: 10 }).map((_, k) => <div key={k} className="h-36 animate-pulse rounded-xl border border-border/60 bg-muted/30" />)}
      {held.map((c) => { const anchor = c.symbol === "CC"; const w = c.weight ?? c.target ?? 0; return (
        <AssetLink to="/asset/$id" params={{ id: c.id ?? CANDIDATES.find((a) => a.symbol === c.symbol)?.id ?? c.symbol }} key={c.symbol} className={`group relative flex h-full min-h-[196px] flex-col overflow-hidden rounded-xl border bg-card p-3 transition-colors hover:border-primary/60 sm:p-4 ${anchor ? "border-primary/50" : "border-border/60"}`}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-[10px] font-bold text-primary">{c.symbol.slice(0, 4)}</span>
              <div className="min-w-0"><p className="truncate text-sm font-bold">{c.symbol}</p><p className="truncate text-[10px] text-muted-foreground">{c.name ?? ""}</p></div>
            </div>
            {c.native && <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[9px]">Native</Badge>}
          </div>
          <p className="mt-3 break-all text-base font-semibold tabular-nums sm:text-lg">{fmt(c.price)}</p>
          <p className="text-[11px] tabular-nums">{chg(c.change24h)} <span className="text-muted-foreground">24H</span></p>
          <div className="mt-auto pt-3">
            <div className="flex justify-between text-[10px] text-muted-foreground"><span>Weight</span><span className="tabular-nums text-foreground">{pct(w)}</span></div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, w * 100 * (anchor ? 1 : 25))}%` }} /></div>
          </div>
        </AssetLink>); })}
    </div>
  </section>;
}

/** Pricing Formula card: the live basket, every held constituent with its weight. */
function FormulaConstituents() {
  const live = useLiveCip(15_000);
  const held = heldConstituents(live);
  const screened = screenedOutConstituents(live);
  const eco = held.filter((c) => c.symbol !== "CC").length;
  const rows: LiveConstituent[] = held.length
    ? held
    : CIP_CHART_ASSETS.map((a) => ({ symbol: a.symbol, name: a.name, target: targetWeight(a.symbol), weight: targetWeight(a.symbol) }));
  const ecosystemCount = eco || 29;
  return <>
    <div className="rounded-md border border-border bg-background p-4 text-sm">
      <p className="text-xs text-muted-foreground">CIPX · daily-rebalanced reference basket</p>
      <p className="mt-3 break-words">I(d) = I(d−1) × Σ w(i,d−1) × P(i,d)/P(i,d−1)</p>
      <p className="mt-2 text-xs text-muted-foreground">The sum includes every held constituent below. w is its prior reset weight; P is its observed USD price.</p>
      <p className="mt-3 text-xs text-muted-foreground">Base = 1,000 on 19 Nov 2026, 10:34 UTC · N = {ecosystemCount} at inception</p>
    </div>
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Constituents in the formula · {rows.length} held</p>
        <p className="text-[10px] text-muted-foreground">target · live</p>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
        {rows.map((c) => <div key={c.symbol} data-direction={changeDirection(c.change24h)} className={`rounded-md border p-2 text-center ${changeDirection(c.change24h) === "gain" ? "border-success/40 bg-success/10" : changeDirection(c.change24h) === "loss" ? "border-destructive/40 bg-destructive/10" : "border-border bg-background/60"}`}>
          <p className="truncate text-[10px] font-semibold text-muted-foreground" title={c.name ?? c.symbol}>{c.symbol}</p>
          <p className="mt-1 text-xs font-bold tabular-nums">{pct(c.target ?? 0)}</p>
          <p className="text-[9px] tabular-nums text-muted-foreground">{Number.isFinite(c.weight ?? Number.NaN) ? `live ${pct(c.weight ?? 0)}` : "—"}</p>
          <p className={`mt-1 text-[10px] tabular-nums ${changeDirection(c.change24h) === "gain" ? "text-success" : changeDirection(c.change24h) === "loss" ? "text-destructive" : "text-muted-foreground"}`}>{c.change24h == null ? "24H —" : `${c.change24h > 0 ? "+" : ""}${c.change24h.toFixed(2)}% · 24H`}</p>
        </div>)}
      </div>
      {screened.length ? <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">Screened out: {screened.map((c) => <span key={c.symbol} className="mr-1.5 inline-block" title={c.excluded ?? "Not eligible"}>{c.symbol}</span>)}</p> : null}
    </div>
    <p className="text-xs text-muted-foreground">A +1% CC move alone adds {(CIP.base * CIP.anchorWeight * 0.01).toFixed(0)} index points at inception weights. A +1% move in one ecosystem asset adds approximately {(CIP.base * (CIP.anchorWeight / ecosystemCount) * 0.01).toFixed(1)} points.</p>
  </>;
}


/** The basket's three sleeves, as a bar rather than a sentence. Same figures as the methodology. */
const SLEEVES = [
  ["50%", "Canton Coin", "The anchor. One holding, half the basket.", "var(--primary)"],
  // Lime, cyan, violet: the site's own neon set. The chart palette's #ff8a5c reads as a warning
  // on a weight bar, and warm tones are out across this site.
  ["40%", "Criteria-met tokens", "Official Canton Registry and ecosystem-partner tokens that clear the liquidity and market-cap screens, weighted equally.", "var(--cip-neon-2, #22e6ff)"],
  ["10%", "Other registered", "Other publicly traded Canton registered tokens, weighted equally.", "var(--cip-neon-6, #a06bff)"],
] as const;

function WeightSplit() {
  return <div className="mt-5">
    <div className="flex h-2 overflow-hidden rounded-full" role="img" aria-label="Basket weights: 50% Canton Coin, 40% criteria-met tokens, 10% other registered tokens">
      {SLEEVES.map(([w, label, , color]) => <span key={label} style={{ width: w, background: color }} title={`${w} ${label}`} />)}
    </div>
    <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-3">
      {SLEEVES.map(([w, label, note, color]) => <div key={label}>
        <dt className="flex items-baseline gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} /><span className="text-sm font-bold tabular-nums">{w}</span><span className="text-xs font-semibold">{label}</span></dt>
        <dd className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{note}</dd>
      </div>)}
    </dl>
    <p className="mt-3 text-[11px] text-muted-foreground">Weights reset daily at 00:00 UTC. A missing price pauses the reset rather than being booked as zero, so the level never moves on a gap. No CIPX token has been issued. <Link to="/index?tab=methodology" className="underline decoration-dotted underline-offset-4">How it is priced →</Link></p>
  </div>;
}

const TABS = [
  ["overview", "Overview"], ["technicals", "Technicals"], ["constituents", "Constituents"], ["fundamentals", "Fundamentals"],
  ["performance", "Performance"], ["sensitivity", "Sensitivity"], ["methodology", "Methodology"], ["shock", "Canton Shock"], ["lab", "Analyst"],
] as const;
const TAB_TRIGGER = "whitespace-nowrap rounded-full px-4 py-2 text-sm data-[state=active]:bg-primary data-[state=active]:text-primary-foreground";
type TabKey = (typeof TABS)[number][0];
const isTab = (v: string | null): v is TabKey => !!v && TABS.some(([k]) => k === v);

function Block({ children }: { children: ReactNode }) { return <div className="space-y-10">{children}</div>; }

export default function CipIndexExperience() {
  const { idx, ticks, refresh, refreshing } = useCipIndexFeed();
  const level = idx && Number.isFinite(idx.currentLevel) ? idx.currentLevel : null;
  const constituents = (idx?.constituents ?? []) as LiveConstituent[];
  const [scenario, setScenario] = useState("observed");
  const [tab, setTab] = useState<TabKey>("overview");
  useEffect(() => {
    const url = new URL(window.location.href);
    setScenario(url.searchParams.get("scenario") === "backtested" ? "backtested" : "observed");
    const t = url.searchParams.get("tab");
    if (t === "live-run") { setTab("sensitivity"); url.searchParams.set("tab", "sensitivity"); window.history.replaceState(window.history.state, "", url.toString()); }
    else if (isTab(t)) setTab(t);
  }, []);
  const choose = (t: string) => {
    if (!isTab(t)) return; setTab(t);
    const u = new URL(window.location.href); if (t === "overview") u.searchParams.delete("tab"); else u.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", u.toString());
  };
  const chooseScenario = (value: string) => {
    setScenario(value);
    const url = new URL(window.location.href);
    if (value === "backtested") url.searchParams.set("scenario", value); else url.searchParams.delete("scenario");
    window.history.replaceState(window.history.state, "", url.toString());
  };
  return <main className="min-w-0 text-foreground">
    <section className="border-b border-border bg-background"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10"><div className="grid gap-8 lg:grid-cols-[1.22fr_1fr] lg:items-stretch"><div className="flex flex-col"><PageHeader as="div" className="page-head-inset !pt-0" eyebrow="Canton Index Protocol" primary="Canton Index" secondary="Protocol." lede="A daily-rebalanced reference basket for the Canton ecosystem, priced live from public market data." /><WeightSplit /><div className="mt-auto flex flex-wrap gap-3 pt-4"><Button asChild size="lg"><Link to="/registry">Explore Ecosystem</Link></Button><Button asChild size="lg" variant="outline"><Link to="/signals">Canton Signals</Link></Button><Button asChild size="lg" variant="outline"><Link to="/whitepapers"><BookOpen className="mr-2 h-4 w-4" />Whitepaper</Link></Button></div></div>
      <LiveHeroCard idx={idx} ticks={ticks} onRefresh={refresh} refreshing={refreshing} />
    </div></div></section>
    <Tabs value={scenario} onValueChange={chooseScenario} className="mx-auto max-w-7xl px-4 pt-6 sm:px-6"><TabsList aria-label="Index scenarios" className="h-auto w-full justify-start gap-1 bg-transparent p-0"><TabsTrigger value="observed" className={TAB_TRIGGER}>Observed Index</TabsTrigger><TabsTrigger value="backtested" className={TAB_TRIGGER}>Six-Month Backtest</TabsTrigger></TabsList></Tabs>
    {scenario === "backtested" ? <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><SixMonthBacktest /></div> : <>
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-bold sm:text-xl">Lay any constituent over the index.</h2><p className="mt-1 max-w-2xl text-xs text-muted-foreground">The lime area is CIPX in points. Every other line is one constituent's own price indexed to 100, so you can see which holdings carried the level and which fought it. Click a token below the chart to add or drop its line; click its name anywhere on this page to open its full pricing chart over the top.</p></div>
        <p className="text-xs text-muted-foreground">Scenario 1 · observed levels and live intraday marks. The hypothetical backtest is kept in its own scenario.</p>
      </div>
      <CipIndexCharts showContribution={false} />
    </div>
    <Tabs value={tab} onValueChange={choose}>
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto max-w-7xl overflow-x-auto px-4 py-3 sm:px-6">
          <TabsList className="h-auto w-max gap-1 rounded-full bg-muted/60 p-1">
            {TABS.map(([k, label]) => <Fragment key={k}>
              {k === "lab" && <AssetLink to="/signals" className={`inline-flex items-center justify-center whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${TAB_TRIGGER}`}>Signal Feed</AssetLink>}
              <TabsTrigger value={k} className={TAB_TRIGGER}>{label}</TabsTrigger>
            </Fragment>)}
          </TabsList>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {tab === "overview" && <Block>
          <section><div className="mb-8 max-w-3xl"><p className="text-xs font-semibold text-primary">What is the CIPX Index?</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">One benchmark for the Canton ecosystem.</h2><p className="mt-3 text-sm text-muted-foreground">The Canton economy spans its native coin, interoperable infrastructure and tokenised-asset services. CIPX combines eligible priceable assets into a single transparent reference level, while keeping institutional adoption and company research separate from investable token exposure.</p></div><div className="grid gap-4 sm:grid-cols-3">{[{ icon: Layers, title: "Composite, not a token", text: "A reference basket: 50% Canton Coin, 40% criteria-met Registry and partner tokens, 10% other publicly traded Canton registered tokens. Index participants with Validators or Super Validators on Canton's Network are covered as well. No CIPX token has been issued." }, { icon: Scale, title: "Mathematically transparent", text: "Value the prior holdings, then reset weights daily at 00:00 UTC. A missing held-asset price pauses the reset; it is never booked as zero." }, { icon: Workflow, title: "Built for Canton research", text: "Connect the benchmark with sourced company profiles, signal coverage and the protocol whitepaper." }].map((item) => <Card className="rounded-lg border-border/60" key={item.title}><CardHeader className="pb-2"><div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><item.icon className="h-4 w-4" /></div><CardTitle className="mt-3 text-base">{item.title}</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">{item.text}</CardContent></Card>)}</div></section>
          <section aria-label="Signals Analyst"><div className="mb-4 flex items-center gap-3"><Activity className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold text-muted-foreground">Signals Analyst — open on the index</h2><div className="h-px flex-1 bg-border" /></div><p className="mb-4 max-w-3xl text-sm text-muted-foreground">Ask about a constituent, a move in the level or the rebalancing rules. The analyst answers from this site's own sourced record and links what it used, so an answer can be checked rather than taken.</p><div className="dsk-embed -mx-4 sm:-mx-6"><AnalystDesk /></div></section>
        </Block>}
        {tab === "technicals" && <div className="-mx-4 sm:-mx-6"><IndexDashboard ticks={ticks} daily={idx?.series ?? []} level={level} constituents={constituents} generated={idx?.generated} lastRebalance={idx?.lastRebalance} /></div>}
        {tab === "shock" && <CipSensitivityPanel section="shock" />}
        {tab === "constituents" && <ConstituentPricingOverlay><Block><section><div className="mb-4 flex items-center gap-3"><Activity className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold text-muted-foreground">CIPX Index — Constituent Reference Chart</h2><div className="h-px flex-1 bg-border" /></div><CipReferenceChart /></section><ConstituentGrid /><section><div className="mb-4 flex items-center gap-3"><Activity className="h-4 w-4 text-primary" /><h2 className="text-xs font-semibold text-muted-foreground">CIPX Index — Live Pricing</h2><div className="h-px flex-1 bg-border" /></div><LiveHeroCard idx={idx} ticks={ticks} onRefresh={refresh} refreshing={refreshing} /></section><CipContribution /></Block></ConstituentPricingOverlay>}
        {tab === "fundamentals" && <FundamentalsTab constituents={constituents} />}
        {tab === "performance" && <PerformanceTab constituents={constituents} level={level} />}
        {tab === "sensitivity" && <CipSensitivityPanel section="analysis" />}
        {tab === "methodology" && <Block>
          <section><div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]"><div><p className="text-xs font-semibold text-primary">Methodology</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">How the index is priced.</h2><p className="mt-3 text-sm text-muted-foreground">CIPX is a daily-reset basket, not the Strategy buy-and-hold model. The supplied CIPX whitepaper governs every weight and eligibility rule.</p><p className="mt-3 text-sm text-muted-foreground">Every constituent is priced from public market data. The weighting rules, constituent list and rebalancing schedule are published in the protocol whitepaper for independent review. Index participants that run Validators or Super Validators on Canton's Network are covered as well. Last updated 19 November 2026 at 10:34 UTC.</p><ol className="mt-6 space-y-4 text-sm">{[["Observe and screen", "Public USD prices are required. Registry assets need at least $100,000 in 24H volume and $1,000,000 market cap. Stablecoins are excluded."], ["Value prior holdings", "Calculate each held asset’s price ratio and aggregate using the prior reset weights."], ["Reset at 00:00 UTC", "Canton Coin receives 50%; eligible ecosystem assets share 50% equally. Pause the reset if a held price is missing."], ["Publish with provenance", "Record the observation date, level and freshness. Do not invent missing history or claim an issued CIPX token."], ["Attribute constituent moves", "Show each held token’s target and observed weight alongside its 24-hour return. Positive returns are green, negative returns red; missing quotes remain neutral."], ["Measure observed risk", "Sharpe and Sortino use consecutive observed daily returns, without annualization, with a 0% risk-free rate and downside target. Gaps are excluded; insufficient or zero-variance samples remain unavailable."], ["Separate shocks from performance", "Canton Shock applies hypothetical Canton Coin and ecosystem moves at reset weights. Scenarios exclude fees, slippage and staking yield and never enter observed index history."]].map(([title, text], i) => <li className="flex gap-3" key={title}><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span><div><p className="font-semibold">{title}</p><p className="mt-1 text-muted-foreground">{text}</p></div></li>)}</ol></div><Card className="rounded-lg border-border/60"><CardHeader><CardTitle className="text-xs font-semibold text-primary">Pricing Formula</CardTitle></CardHeader><CardContent className="space-y-4"><FormulaConstituents /></CardContent></Card></div></section>
          <section><h2 className="mb-6 text-2xl font-bold">Basket Details & Economic Model</h2><CipIndexPanel /></section>
        </Block>}
        {tab === "lab" && <div className="dsk-embed -mx-4 sm:-mx-6"><AnalystDesk /></div>}
      </div>
    </Tabs>
    </>}
  </main>;
}
