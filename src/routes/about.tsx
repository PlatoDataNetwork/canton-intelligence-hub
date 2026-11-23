import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/about")({
  head: () => meta("About — Canton Signals", "Why we are building free, open, sourced intelligence for the Canton Network community — and every tool we publish: the project registry, GitHub analytics, the Intelligence feed, the Canton Index, the 3D Canton Universe and long-form research."),
  component: About,
});

const VALUES = [
  ["Open by default", "Everything we publish is free to read. No account walls, no gated reports."],
  ["Sourced, always", "Every story, figure and profile links back to where it came from, so you can check it yourself."],
  ["Signal over noise", "We track what projects ship, not just what they announce."],
  ["Built with the community", "Corrections, tips and new projects come from people like you."],
  ["Independent", "No project pays for coverage. Rankings and showcases follow the evidence, not sponsorships."],
  ["Free forever", "The registry, the feed and the research stay free. Open intelligence only works if everyone can read it."],
  ["Facts you can check", "Every claim carries its source and date, so you never have to take our word for it."],
  ["For every audience", "Builder, institution, journalist or newcomer — the same facts, explained at your level."],
  ["Corrected in the open", "When something we published turns out to be wrong, we fix it on the page and say what changed."],
];

const TOOLS = [
  ["Project Registry", "Browse every company building on Canton, with profiles, websites, whitepapers and live views.", "/app/registry"],
  ["Canton Signal Feed", "Hourly news from Canton and the registry, with Muse briefings and full source attribution.", "/intelligence"],
  ["GitHub Analytics", "Commits, contributors, languages and releases across thousands of repositories.", "/app/registry"],
  ["Canton Universe", "Fly through 300+ Canton Network pages arranged as an interactive 3D map.", "/app/universe"],
  ["Canton Showcase", "A showcase of every company building on Canton, written from its own website.", "/app/showcase"],
  ["Whitepapers", "Long-form papers on the Canton Network, starting with our ecosystem deep dive.", "/app/whitepapers"],
  ["Divergence Monitor", "Where engineering activity and official announcements move in different directions.", "/app/divergence"],
  ["Knowledge Graph", "Evidence-cited relationships between projects, repos and categories, mapped visually.", "/app/graph"],
  ["Canton Index", "A daily-rebalanced reference basket of Canton Coin and the ecosystem's publicly traded tokens, priced from live market data.", "/app/index"],
];

function About() {
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">About</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Make the Canton<br /><em>Understandable to Everyone.</em></h1>
        <p className="site-p">
          Canton Network connects institutions that would never share a single ledger — and lets them
          transact privately, together. It is quietly becoming the backbone of tokenized finance. Yet for
          most people, it is a black box.
        </p>
        <p className="site-p">
          Canton Signals exists to open that box. Owned and published by Infiniti Markets LLC, we combine a
          living registry, code activity, a news feed and long-form research into one place, so builders,
          investors, journalists and newcomers can all start from the same facts.
        </p>
      </section>
      <section className="site-sec" style={{ paddingTop: 40 }}>
        <div className="site-eyebrow">What we stand for</div>
        <div className="site-grid">
          {VALUES.map(([t, d], i) => (
            <div className="site-card" key={t}>
              <span className="site-num">0{i + 1}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="site-sec" style={{ paddingTop: 40 }}>
        <div className="site-eyebrow">The ecosystem</div>
        <h2 className="site-h1" style={{ textAlign: "left", fontSize: "clamp(1.6rem, 3.4vw, 2.4rem)" }}>
          Everything Canton,<br /><em>in One Place.</em>
        </h2>
        <p className="site-p">Pick a starting point. Each opens inside the dashboard, free for everyone.</p>
        <div className="site-grid" style={{ marginTop: 24 }}>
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
