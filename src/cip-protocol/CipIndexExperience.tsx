import { CipLink as Link } from "./link";
import { Activity, ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import TickerTape from "./TickerTape";
import LiveHeroCard from "./LiveHeroCard";
import IndexDashboard from "./IndexDashboard";
import { useCipIndexFeed } from "./useCipIndexFeed";
import type { LiveConstituent } from "./useLiveCip";

export default function CipIndexExperience() {
  const { idx, ticks } = useCipIndexFeed();
  const level = idx && Number.isFinite(idx.currentLevel) ? idx.currentLevel : null;
  return <main className="min-w-0 text-foreground">
    <div className="sticky top-0 z-20"><TickerTape /></div>
    <section className="border-b border-border bg-background"><div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16"><div className="grid gap-8 lg:grid-cols-[1.22fr_1fr] lg:items-stretch"><div className="flex flex-col"><div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em] text-primary"><Activity className="h-4 w-4" />Canton Index Protocol</div><h1 className="mt-6 text-5xl! font-bold leading-[1.02] tracking-tight sm:text-6xl! lg:text-[84px]!">Canton Index<br /><span className="text-muted-foreground">Protocol.</span></h1><p className="mt-8 max-w-2xl text-[17px] leading-[1.6] text-muted-foreground lg:text-[22px] lg:leading-[1.5]">CIP is a daily-rebalanced reference basket of Canton Coin and 25 eligible ecosystem assets, priced live. Canton Coin anchors 50% of the basket; the remaining 50% is shared equally across the ecosystem sleeve (2% each), starting at 1,000 on 19 November 2026 at 10:34 UTC.</p><div className="mt-auto flex flex-wrap gap-3 pt-6"><Button asChild size="lg" variant="outline"><Link to="/app/feed"><Activity className="mr-2 h-4 w-4" />Canton Signals</Link></Button><Button asChild size="lg" variant="outline"><Link to="/app/whitepapers"><BookOpen className="mr-2 h-4 w-4" />Whitepaper</Link></Button><Button asChild size="lg"><Link to="/app/registry">Explore Ecosystem<ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div>
      <LiveHeroCard idx={idx} ticks={ticks} />
    </div></div></section>
    <IndexDashboard ticks={ticks} level={level} constituents={(idx?.constituents ?? []) as LiveConstituent[]} generated={idx?.generated} lastRebalance={idx?.lastRebalance} />
  </main>;
}
