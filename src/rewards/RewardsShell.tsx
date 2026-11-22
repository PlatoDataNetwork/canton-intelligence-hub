import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Compass, Bookmark, PlusCircle, Info, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import "./rewards.css";

// Standalone Rewards app frame: its own sidebar and top bar, no site header.
export function RewardsShell({ children, savedCount = 0 }: { children: ReactNode; savedCount?: number }) {
  return (
    <div className="rwa">
      <aside className="rwa-side">
        <Link to="/app/rewards" className="rwa-brand" aria-label="Canton Signals Rewards — home" title="Canton Signals Rewards — home">
          <BrandMark size={24} />
          <span className="rwa-brand-tag">Rewards</span>
        </Link>
        <nav>
          <Link to="/app/rewards" activeOptions={{ exact: true, includeSearch: false }} className="rwa-nav" activeProps={{ className: "rwa-nav on" }}><Compass size={19} /> Explore</Link>
          <Link to="/app/rewards" hash="watchlist" className="rwa-nav"><Bookmark size={19} /> My Watchlist {savedCount > 0 && <em>{savedCount}</em>}</Link>
          <Link to="/rewards/submit" className="rwa-nav" activeProps={{ className: "rwa-nav on" }}><PlusCircle size={19} /> List Your Program</Link>
        </nav>
        <div className="rwa-sep" />
        <div className="rwa-help"><Info size={16} /> Every card links to the company's official site. Flip a card to read its reward summary.</div>
        <div className="rwa-foot">Canton Ecosystem<br />Rewards &amp; Engagement</div>
      </aside>
      <div className="rwa-main">
        <header className="rwa-top">
          <a href="/" className="rwa-home"><BrandMark /></a>
          <a href="/" className="rwa-back">Canton Signals <ArrowUpRight size={14} /></a>
        </header>
        {children}
      </div>
    </div>
  );
}
