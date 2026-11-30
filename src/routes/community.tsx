import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/community")({
  head: () => meta("Canton Signals Community — Build Canton Intelligence Together", "Join the Canton Signals community: follow the Signal Feed, ask the Agent, suggest new Canton projects and share open research with other builders."),
  component: Community,
});

const WAYS = [
  ["Follow the Signal Feed", "The fastest way to keep up with Canton. New signals land every hour.", "/feed"],
  ["Ask the Analyst", "Our AI research analyst knows the whole ecosystem. Open the dashboard and tap the chat bubble.", "/overview"],
  ["Add or correct a project", "Building on Canton, or spotted something out of date? Tell us and we'll update the registry.", "/registry"],
  ["Share the research", "Every signal has its own link. Pass it on — open intelligence grows when it is shared.", "/research"],
];

function Community() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Community</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Built in the open.<br /><em>Better together.</em></h1>
        <p className="site-p">
          Canton Signals is for builders, institutions, researchers and anyone curious about the
          future of finance. Here is how to take part.
        </p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="site-grid">
          {WAYS.map(([t, d, href], i) => (
            <a className="site-card" key={t} href={href}>
              <span className="site-num">0{i + 1}</span>
              <h2 className="site-h3">{t}</h2>
              <p>{d}</p>
              <span className="site-read">Open →</span>
            </a>
          ))}
        </div>
        <div className="site-ctas" style={{ justifyContent: "flex-start", marginTop: 56 }}>
          <a href="/overview" className="site-btn primary">100% Free Access →</a>
        </div>
      </section>
    </SiteLayout>
  );
}
