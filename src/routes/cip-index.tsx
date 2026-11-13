import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/cip-index")({
  head: () => meta("Canton Index Protocol — CIP Index", "Explore CIP: a daily-rebalanced Canton ecosystem reference basket with 25% Canton Coin, constituent prices, transparent methodology and modeled token NAV."),
  component: CipIndex,
});

const SECTIONS = [
  ["Allocation", "25% Canton Coin", "Canton Coin anchors the basket at each daily reset. The remaining 75% is divided equally among eligible Canton-connected project tokens."],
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
        <p className="site-p">25% Canton Coin. 75% Canton-connected projects. A transparent basket, balanced daily.</p>
        <div className="site-ctas">
          <a href="/app/index" className="site-btn primary">Open CIP Index →</a>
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