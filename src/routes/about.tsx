import { createFileRoute } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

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
      <section className="site-page-head">
        <div className="site-eyebrow">Our mission</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Make Canton understandable<br /><em>to everyone.</em></h1>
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
    </SiteLayout>
  );
}
