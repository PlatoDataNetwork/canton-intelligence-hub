import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHead, LinkPanel } from "@/components/site/SiteKit";

export const Route = createFileRoute("/ecosystem")({
  head: () => meta("Ecosystem — Canton Open Intelligence", "Explore the Canton project registry, GitHub analytics, the Signal Feed and the 3D Canton Universe."),
  component: Ecosystem,
});

const TOOLS = [
  ["Project Registry", "Browse every company building on Canton, with profiles, websites, whitepapers and live views.", "/app/registry"],
  ["Canton Signal Feed", "Hourly news from Canton and the registry, with Muse briefings and full source attribution.", "/feed"],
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
      <PageHead eyebrow="Ecosystem" title={<>Everything Canton,<br /><em>in one place.</em></>} aside={<LinkPanel label="Related pages" links={[["Mission", "/about"], ["Research", "/research"], ["Community", "/app/community"]]} />}>
        <p className="site-p">Pick a starting point. Each opens inside the dashboard, free for everyone.</p>
            </PageHead>
      <section className="sk-wrap">
        <div className="sk-rows">
          {TOOLS.map(([t, d, href], i) => (
            <a className="sk-row" key={t} href={href}>
              <span className="n">0{i + 1}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className="go">Open →</span>
            </a>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
