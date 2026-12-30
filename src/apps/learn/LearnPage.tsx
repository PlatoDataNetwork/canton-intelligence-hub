import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { dayLabel } from "@/network/model";
import { Out } from "../ui";
import { CHECKED, GUIDES, SOURCES } from "./guides";
import "./learn.css";

export function LearnPage({ slug }: { slug?: string }) {
  const guide = GUIDES.find((g) => g.slug === slug) ?? GUIDES[0]!, next = GUIDES[GUIDES.indexOf(guide) + 1];
  const sources = [...new Set(guide.steps.flatMap((s) => s.sources))];
  return <main className="ap">
    <PageHeader as="header" className="page-head-inset" eyebrow="Research" primary="Learn DeFi." secondary="Canton, step by step." lede="Short guides to privacy, fees, settlement and governance on the Canton Network, each checked against its source." />
    <div className="ln">
      <nav className="ln-nav" aria-label="Guides"><ol>{GUIDES.map((g) => <li key={g.slug}><Link to="/learn" search={{ guide: g.slug }} aria-current={g === guide ? "page" : undefined} resetScroll={false}><small>{g.level}</small>{g.title}</Link></li>)}</ol></nav>
      <article className="ln-guide" key={guide.slug}>
        <h2>{guide.title}</h2><p className="ln-lead">{guide.summary}</p>
        <ol className="ln-steps">{guide.steps.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.text}</p><p className="ap-fine">Source: {s.sources.map((id, i) => <span key={id}>{i > 0 && ", "}<Out href={SOURCES[id].url}>{SOURCES[id].title}</Out></span>)}</p></li>)}</ol>
        <div className="ap-banner"><b>Keep in mind</b><span>{guide.watch}</span></div>
        <h3>Go further on this site</h3>
        <ul className="ln-links">{guide.related.map((r) => <li key={r.to}><a className="ap-link" href={r.to}>{r.label}</a></li>)}</ul>
        {next && <p><Link className="ap-btn" to="/learn" search={{ guide: next.slug }}>Next: {next.title}</Link></p>}
        <p className="ap-fine">Checked on {dayLabel(CHECKED)} against {sources.length} {sources.length === 1 ? "page" : "pages"} linked above. Network rules change, so follow the links for current settings. For education only: not investment, legal or tax advice. <Link to="/disclaimer" className="ap-link">Disclaimer</Link></p>
      </article>
    </div>
  </main>;
}
