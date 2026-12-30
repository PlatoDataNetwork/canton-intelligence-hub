import { startedOnLong } from "./start-date";
import { useState } from "react";
import { ArrowUpRight, BookOpen, Download, LineChart } from "lucide-react";
import { CipLink as Link } from "./link";
import { CIP, CIP_CONSTITUENTS, CIP_EXCLUDED, CIP_NOTICE, modelNav, targetWeight } from "./cip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function CipSummaryCard() {
  return <div className="h-full rounded-2xl border border-border bg-card p-6 pt-14 flex flex-col gap-4">
    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><LineChart className="w-4 h-4 text-primary" /> CIPX Index <span className="ml-auto text-xs text-muted-foreground">Inception observation</span></div>
    <div className="text-4xl font-bold tabular-nums">1,000.00</div>
    <p className="text-sm text-muted-foreground">50% Canton Coin · 29 ecosystem assets · Daily reset at 00:00 UTC</p>
    <p className="text-xs text-muted-foreground">Inception {startedOnLong()} · base 1,000 · No simulated performance history</p>
    <Button asChild variant="outline" size="sm" className="mt-auto self-start"><Link to="/index">View CIPX Index <ArrowUpRight className="w-4 h-4 ml-2" /></Link></Button>
  </div>;
}

export default function CipIndexPanel() {
  const [capital, setCapital] = useState(1000000);
  const [liabilities, setLiabilities] = useState(0);
  const download = () => {
    const blob = new Blob([JSON.stringify({ rules: CIP, observation: CIP.inception, level: CIP.base, liveError: true, constituents: CIP_CONSTITUENTS.map((c) => ({ ...c, weight: targetWeight(c.symbol) })), excluded: CIP_EXCLUDED }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "cip-inception-observation.json"; a.click(); URL.revokeObjectURL(url);
  };
  return <div className="space-y-8">
    <div className="border-l-2 border-primary bg-primary/5 p-4 text-sm">{CIP_NOTICE}</div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 border-y border-border py-6">
      {[ ["Index level · inception", "1,000.00"], ["Canton Coin target", "50.0000%"], ["Ecosystem sleeve", "25 × 2%"], ["Rebalance · UTC", "Daily / 00:00"] ].map(([label, value]) => <div key={label}><p className="text-xs text-muted-foreground mb-2">{label}</p><p className="text-xl sm:text-2xl font-semibold tabular-nums break-words">{value}</p></div>)}
    </div>
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><span>Inception: {startedOnLong()}</span><span>Live-run inception</span><span>Live endpoint unavailable</span><Button variant="outline" size="sm" onClick={download}><Download className="w-4 h-4 mr-2" /> Export observation</Button></div>
    <Tabs defaultValue="included">
      <TabsList><TabsTrigger value="included">Constituents (13)</TabsTrigger><TabsTrigger value="excluded">Screened out (9)</TabsTrigger><TabsTrigger value="method">Methodology</TabsTrigger></TabsList>
      <TabsContent value="included" className="mt-5"><div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-xs text-muted-foreground border-b border-border"><tr>{["Asset", "Name", "Target weight", "USD · 19 Nov 2026", "Class"].map((h) => <th key={h} className="py-3 pr-4 whitespace-nowrap">{h}</th>)}</tr></thead><tbody>{CIP_CONSTITUENTS.map((c) => <tr key={c.symbol} className="border-b border-border/60"><td className="py-3 pr-4 font-semibold text-primary">{c.symbol}</td><td className="py-3 pr-4 whitespace-nowrap">{c.name}</td><td className="py-3 pr-4 tabular-nums">{(targetWeight(c.symbol) * 100).toFixed(4)}%</td><td className="py-3 pr-4 tabular-nums">${c.price.toLocaleString("en-US", { maximumSignificantDigits: 8 })}</td><td className="py-3 whitespace-nowrap text-muted-foreground">{c.native ? "Canton native" : "Registry"}</td></tr>)}</tbody></table></div><p className="text-xs text-muted-foreground mt-3">Prices are the supplied whitepaper’s observation, not fresh market quotes. Targets apply at the reset; intraday weights drift.</p></TabsContent>
      <TabsContent value="excluded" className="mt-5"><div className="divide-y divide-border">{CIP_EXCLUDED.map((c) => <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-2" key={c.symbol}><span className="font-semibold w-20">{c.symbol}</span><span className="sm:w-44 text-sm">{c.name}</span><span className="text-sm text-muted-foreground">{c.verdict}</span></div>)}</div></TabsContent>
      <TabsContent value="method" className="mt-5 space-y-5 text-sm leading-relaxed">
        <h2 className="text-xl font-semibold">Observation → Value → Reset → Publish</h2>
        <p>Canton Coin holds 50% of net asset value. The other half is split 40% equally across every criteria-met ecosystem asset, 5% across those with an Official Canton Registry profile and 5% across the named small-cap sleeve. The base is 1,000 at the first observation on {startedOnLong()}; there is no backfilled index history.</p>
        <p>Registry tokens require a public USD price, at least $100,000 in 24-hour volume and at least $1,000,000 market capitalisation. Stablecoins are excluded. Canton-native assets are exempt from liquidity and size tests, but must still be priceable and not stablecoins.</p>
        <pre className="overflow-x-auto bg-muted p-4 rounded-md text-xs">I(d) = I(d−1) × [0.50 × P(CC,d)/P(CC,d−1) + (0.50/N) × Σ P(i,d)/P(i,d−1)]</pre>
        <p>Value yesterday’s holdings before resetting the weights. If any held asset lacks a price, pause the reset, retain the previous units and record the skipped day; never mark it to zero.</p>
        <p>A 10% rise in CC with all ecosystem assets unchanged moves the index from 1,000 to 1,050 (+5%). Fees, slippage, taxes, custody costs and staking yield are excluded.</p>
        <Button asChild variant="outline"><Link to="/whitepapers"><BookOpen className="w-4 h-4 mr-2" /> Read the full whitepaper</Link></Button>
      </TabsContent>
    </Tabs>
    <section className="border-t border-border pt-6 space-y-4">
      <h2 className="text-xl font-semibold">Modelled NAV — hypothetical, not a token price</h2>
      <div className="grid sm:grid-cols-3 gap-4 items-end"><label className="text-sm space-y-2 block">Assumed basket capital (USD)<Input type="number" min="0" value={capital} onChange={(e) => setCapital(Math.max(0, Number(e.target.value) || 0))} /></label><label className="text-sm space-y-2 block">Assumed liabilities (USD)<Input type="number" min="0" value={liabilities} onChange={(e) => setLiabilities(Math.max(0, Number(e.target.value) || 0))} /></label><div><p className="text-xs text-muted-foreground">Modelled NAV per CIPX</p><p className="text-3xl tabular-nums">${modelNav(CIP.base, capital, liabilities).toFixed(6)}</p></div></div>
      <p className="text-xs text-muted-foreground">Assumed float: 100,000,000 CIPX. At $1,000,000 capital and zero liabilities, NAV = index / 100,000. There are no verified reserves or issued tokens.</p>
    </section>
  </div>;
}