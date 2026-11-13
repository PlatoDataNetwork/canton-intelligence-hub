import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/research")({
  head: () => meta("Research — Canton Open Intelligence", "White papers and long-form analysis on the Canton Network: tokenization, Canton vs. Chainlink, Canton vs. R3 Corda and more."),
  component: Research,
});

const TOOLS = [
  ["Canton Deep Dive", "Our white paper on how Canton works, who uses it and where it is going.", "/app/whitepapers/canton-network-ecosystem-deep-dive"],
  ["Research Library", "Long-form analysis: tokenization platforms, Canton vs. Chainlink, Canton vs. R3 Corda and more.", "/app/research"],
];

function Research() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Research</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Canton, studied<br /><em>in depth.</em></h1>
        <p className="site-p">White papers and long-form analysis, free for everyone.</p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="site-grid">
          {TOOLS.map(([t, d, href], i) => (
            <a className="site-card" key={t} href={href}>
              <span className="site-num">0{i + 1}</span>
              <h3>{t} →</h3>
              <p>{d}</p>
            </a>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
