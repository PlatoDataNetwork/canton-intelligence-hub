import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/cip-index")({
  head: () => meta("Canton Index Protocol — CIP Index", "Explore CIP: a daily-rebalanced Canton ecosystem reference basket with 50% Canton Coin, constituent prices, transparent methodology and modeled token NAV."),
  component: CipIndex,
});

const SECTIONS = [
  ["Allocation", "50% Canton Coin", "Canton Coin anchors the basket at each daily reset. The remaining 50% is divided equally among eligible Canton-connected project tokens."],
  ["Rebalancing", "A daily reset", "Each day’s observed prices first value the existing basket, then reset its allocations. Between resets, weights drift with prices; rebalancing alone creates no profit."],
  ["Constituents", "Public prices, clear eligibility", "Review prices, 24-hour changes, market caps, volumes and source links. Stablecoins are excluded; candidates must pass the stated liquidity screens."],
  ["Methodology", "Math you can inspect", "Follow the weighted daily returns, compounding and modeled unit counts. Historical CIP levels use observed baskets, not today’s membership projected backward."],
  ["Token economics", "Basket value is not token price", "An issued CIP token would require verifiable constituent reserves, liabilities and circulating supply. The NAV calculator is illustrative, not proof of backing."],
  ["Transparency", "A reference basket today", "CIP token issuance, custody, minting and redemption are not connected. The current index is a research reference, not an investable product or investment advice."],
];

function CipIndex() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">CIP Index</div>
        <h1 className="site-h2">Canton Index Protocol</h1>
        <p className="site-p">50% Canton Coin. 50% Canton-connected projects. A transparent basket, balanced daily.</p>
        <div className="site-ctas">
          <a href="/app/index" className="site-btn primary">Open CIP Index →</a>
          <Button asChild variant="outline" className="site-btn ghost"><a href="/app/short-simulator">Short-position simulator →</a></Button>
        </div>
      </section>
      <section className="site-sec">
        <h2 className="site-h2">The native token — CIPX</h2>
        <div className="site-grid">
          <div className="site-card">
            <span className="site-kind">Fixed supply</span>
            <h3>100,000,000 CIPX</h3>
            <p>The total supply is fixed at one hundred million tokens. No further issuance is part of the design.</p>
          </div>
          <div className="site-card">
            <span className="site-kind">Starting reference price</span>
            <h3>$0.01 per CIPX</h3>
            <p>A hypothetical design assumption — not a market price and not a guaranteed redemption value. It implies an initial modelled value of $1,000,000 across the full fixed supply — a hypothetical modelled value, not funds raised, market capitalization or verified reserves.</p>
          </div>
          <div className="site-card">
            <span className="site-kind">Status</span>
            <h3>Design parameters, not issuance</h3>
            <p>No CIPX token has been issued: there is no mint, custody, verified reserve or circulating supply. These figures are model assumptions, not observed market facts.</p>
          </div>
        </div>
      </section>
      <section className="site-sec">
        <h2 className="site-h2">Inside the Canton basket</h2>
        <div className="site-grid">
          {SECTIONS.map(([label, title, description]) => (
            <a href="/app/index" className="site-card" key={label}>
              <span className="site-kind">{label}</span>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="site-read">Explore CIP →</span>
            </a>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}