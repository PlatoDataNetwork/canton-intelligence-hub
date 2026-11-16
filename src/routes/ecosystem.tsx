import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/ecosystem")({
  head: () => meta("Ecosystem — Canton Open Intelligence", "Explore the Canton project registry, GitHub analytics, the Signal Feed and the 3D Canton Universe."),
  component: Ecosystem,
});

const TOOLS = [
  ["Project Registry", "Browse every company building on Canton, with profiles, websites, whitepapers and live views.", "/app/registry"],
  ["Canton Signal Feed", "Hourly news from Canton and the registry, with Muse briefings and full source attribution.", "/intelligence"],
  ["GitHub Analytics", "Commits, contributors, languages and releases across thousands of repositories.", "/app/registry"],
  ["Canton Universe", "Fly through 300+ Canton Network pages arranged as an interactive 3D map.", "/app/universe"],
  ["Canton Spotlight", "A spotlight on every company building on Canton, written from its own website.", "/app/spotlight"],
  ["Whitepapers", "Long-form papers on the Canton Network, starting with our ecosystem deep dive.", "/app/whitepapers"],
  ["Divergence Monitor", "Where engineering activity and official announcements move in different directions.", "/app/divergence"],
  ["Knowledge Graph", "Evidence-cited relationships between projects, repos and categories, mapped visually.", "/app/graph"],
];

function Ecosystem() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Ecosystem</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Everything Canton,<br /><em>in one place.</em></h1>
        <p className="site-p">Pick a starting point. Each opens inside the dashboard, free for everyone.</p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="site-grid">
          {TOOLS.map(([t, d, href], i) => (
            <a className="site-card" key={t} href={href}>
              <span className="site-num">0{i + 1}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className="site-read">Open →</span>
            </a>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
