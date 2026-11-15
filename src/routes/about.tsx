import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHead, LinkPanel } from "@/components/site/SiteKit";

export const Route = createFileRoute("/about")({
  head: () => meta("Our Mission — Canton Open Intelligence", "Why we are building free, open, sourced intelligence for the Canton Network community."),
  component: About,
});

const VALUES = [
  ["Open by default", "Everything we publish is free to read. No account walls, no gated reports."],
  ["Sourced, always", "Every story, figure and profile links back to where it came from, so you can check it yourself."],
  ["Signal over noise", "We track what projects ship, not just what they announce."],
  ["Built with the community", "Corrections, tips and new projects come from people like you."],
  ["Independent", "No project pays for coverage. Rankings and spotlights follow the evidence, not sponsorships."],
  ["Free forever", "The registry, the feed and the research stay free. Open intelligence only works if everyone can read it."],
  ["Facts you can check", "Every claim carries its source and date, so you never have to take our word for it."],
  ["For every audience", "Builder, institution, journalist or newcomer — the same facts, explained at your level."],
];

function About() {
  return (
    <SiteLayout>
      <PageHead eyebrow="Our mission" title={<>Make Canton understandable<br /><em>to everyone.</em></>} aside={<LinkPanel label="Related" links={[["Explore the ecosystem", "/ecosystem"], ["Read the research", "/research"], ["Join the community", "/app/community"], ["Open the dashboard", "/app"]]} />}>
        <p className="site-p">
          Canton Network connects institutions that would never share a single ledger — and lets them
          transact privately, together. It is quietly becoming the backbone of tokenized finance. Yet for
          most people, it is a black box.
        </p>
        <p className="site-p">
          Canton Open Intelligence exists to open that box. Built by Infiniti Signals, we combine a
          living registry, code activity, a news feed and long-form research into one place, so builders,
          investors, journalists and newcomers can all start from the same facts.
        </p>
            </PageHead>
      <section className="sk-wrap">
        <div className="sk-sec-head"><div className="site-eyebrow">What we stand for</div><h2 className="site-h2">Eight principles.</h2></div>
        <div className="sk-rows">
          {VALUES.map(([t, d], i) => (
            <div className="sk-row" key={t}>
              <span className="n">0{i + 1}</span>
              <h3>{t}</h3>
              <p>{d}</p>
              <span />
            </div>
          ))}
        </div>
      </section>
    </SiteLayout>
  );
}
