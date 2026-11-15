import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHead, LinkPanel } from "@/components/site/SiteKit";

export const Route = createFileRoute("/community")({
  head: () => meta("Community — Canton Open Intelligence", "Join the Canton Open Intelligence community: follow the feed, ask the analyst, suggest projects and share research."),
  component: Community,
});

const WAYS = [
  ["Follow the Signal Feed", "The fastest way to keep up with Canton. New stories land every hour.", "/feed"],
  ["Ask the Analyst", "Our AI research analyst knows the whole ecosystem. Open the dashboard and tap the chat bubble.", "/app"],
  ["Add or correct a project", "Building on Canton, or spotted something out of date? Tell us and we'll update the registry.", "/app/registry"],
  ["Share the research", "Every story has its own link. Pass it on — open intelligence grows when it is shared.", "/app/research"],
];

function Community() {
  return (
    <SiteLayout>
      <PageHead eyebrow="Community" title={<>Built in the open.<br /><em>Better together.</em></>} aside={<LinkPanel label="Related pages" links={[["Mission", "/about"], ["Ecosystem", "/ecosystem"], ["Disclaimer", "/disclaimer"]]} />}>
        <p className="site-p">
          Canton Open Intelligence is for builders, institutions, researchers and anyone curious about the
          future of finance. Here is how to take part.
        </p>
            </PageHead>
      <section className="sk-wrap">
        <div className="sk-rows">
          {WAYS.map(([t, d, href], i) => (
            <a className="sk-row" key={t} href={href}>
              <span className="n">0{i + 1}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span className="go">Open →</span>
            </a>
          ))}
        </div>
        <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 56 }}>
          <a href="/app" className="site-btn primary">100% Free Access →</a>
        </div>
      </section>
    </SiteLayout>
  );
}
