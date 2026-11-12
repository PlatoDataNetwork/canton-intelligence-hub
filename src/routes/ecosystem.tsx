import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/ecosystem")({
  head: () => meta("Ecosystem & Research — Canton Open Intelligence", "Explore the Canton project registry, GitHub analytics, the Signal Feed, the 3D Canton Universe and in-depth research."),
  component: Ecosystem,
});

const TOOLS = [
  ["Project Registry", "Browse every company building on Canton, with profiles, websites, whitepapers and live views.", "/app/registry"],
  ["Canton Signal Feed", "Hourly news from Canton and the registry, with Muse briefings and full source attribution.", "/app/feed"],
  ["GitHub Analytics", "Commits, contributors, languages and releases across thousands of repositories.", "/app/registry"],
  ["Canton Universe", "Fly through 300+ Canton Network pages arranged as an interactive 3D map.", "/app/universe"],
  ["Canton Deep Dive", "Our white paper on how Canton works, who uses it and where it is going.", "/app/whitepaper"],
  ["Research Library", "Long-form analysis: tokenization platforms, Canton vs. Chainlink, Canton vs. R3 Corda and more.", "/app/research"],
];

function Ecosystem() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Ecosystem & Research</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Everything Canton,<br /><em>in one place.</em></h1>
        <p className="site-p">Pick a starting point. Each opens inside the dashboard, free for everyone.</p>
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
