import { Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import hero from "@/assets/infinity-mark.webp.asset.json";
import homeImages from '../../../public/media/home.json';
import { responsiveSource, type ImageCatalog } from '@/lib/responsive-image';
import { useState } from 'react';
import siteStats from '../../../public/canton/data/site-stats.json';
import { HOME_FAQ, HOME_MODIFIED } from "./home-geo";

// Absolute: external hosts (canton.w3ai.io) proxy pages but not the asset path.
export const HERO_URL = `https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app${hero.url}`;
const HOME = homeImages as ImageCatalog;
export const DESKTOP_HERO = responsiveSource(HOME['/home-background'], '100vw', HERO_URL);
export const MOBILE_HERO = responsiveSource(HOME['/home-background-mobile'], '100vw', HERO_URL);
export { HOME_FAQ } from "./home-geo";

const PILLARS = [
  ["01", "The Registry", "More than 750 Canton projects mapped in one place — what they build, who backs them and where to find them."],
  ["02", "Code, not claims", "Thousands of public GitHub repositories tracked for commits, contributors and releases, so activity speaks for itself."],
  ["03", "Signal Feed", "News from Canton and every registry company, gathered hourly and rewritten into clear, sourced briefings."],
  ["04", "Research", "White papers, deep dives and comparisons written for builders, institutions and the curious alike."],
  ["05", "Company Showcase", "Every ecosystem company profiled from its own website and directory listing, with links to its code and socials."],
  ["06", "Canton Galaxy", "The whole ecosystem rendered as an interactive 3D map — browse by category and open any company's details."],
  ["07", "Whitepapers", "The actual papers from Canton and registry companies, collected in one library you can read or download."],
  ["08", "Ask the Analyst", "A built-in research assistant that answers questions about the ecosystem from our own data, with sources."],
  ["09", "Canton Calendar", "Official Canton events, network upgrades and community gatherings, with dates from the official calendars."],
];

const TECHNICAL_TERMS = [
  ["Daml smart contracts", "Daml is the smart-contract language used to define parties, rights and obligations in Canton applications. Its authorization and disclosure model helps each participant see only the contracts and data intended for them.", "https://docs.canton.network/", "Read the official documentation"],
  ["Global Synchronizer", "The Global Synchronizer coordinates ordered messages across the network without giving every participant a copy of every transaction. Validator and Super Validator nodes have different operating roles.", "https://docs.canton.network/", "Explore the architecture"],
  ["REST and OpenAPI", "The Canton Signals public API exposes Registry and Signal data through versioned REST endpoints. The OpenAPI document describes requests, responses and authentication so developers and agents can inspect the contract.", "/api-docs", "Open the API documentation"],
  ["MCP server", "The Model Context Protocol server gives compatible AI assistants a structured way to query the same public project evidence. It complements the REST API; neither service requires a paid subscription.", "/api-docs", "See agent access"],
] as const;

const TOOL_COMPARISON = [
  ["Project Registry", "Identify a company or compare ecosystem sectors", "Directory records, company websites and public code links", "/registry"],
  ["Signal Feed", "Follow current announcements and source-linked reporting", "Original publisher feeds and attributed public articles", "/signals"],
  ["Research", "Read a structured explanation or deep dive", "Dated primary sources, methodology and disclosures", "/research"],
  ["Public API", "Build a repeatable data or agent workflow", "Versioned REST, OpenAPI and MCP interfaces", "/api-docs"],
];

/** The Home page body; `/video` renders it with the intro video already open. */
export function HomePage({ video = false, videoSrc, videoShareUrl }: { video?: boolean; videoSrc?: string | undefined; videoShareUrl?: string | undefined }) {
  const navigate = useNavigate();
  const [imageReady, setImageReady] = useState(false);
  return (
    <SiteLayout initialVideo={video} onVideoClose={video ? () => { void navigate({ to: "/" }); } : undefined} videoSrc={videoSrc} videoShareUrl={videoShareUrl}>
      <section className="site-hero">
        <picture className={`site-hero-image${imageReady ? ' ready' : ''}`}>
          <source media="(max-width: 720px)" type="image/webp" srcSet={MOBILE_HERO.srcSet} sizes="100vw" />
          <img {...DESKTOP_HERO} alt="Canton Signals infinity mark over a dark network background" loading="eager" decoding="async" fetchPriority="high"
            onLoad={() => setImageReady(true)} ref={(image) => { if (image?.complete && image.naturalWidth > 0) setImageReady(true); }} />
        </picture>
        <div>
          <span className="site-badge"><i className="site-dot" /> Open to Everyone. Free Forever.</span>
          <h1 className="site-h1">Canton Signals</h1>
          <p className="site-h1 site-h1-sub"><em>{video ? "Intro Video" : "Network Index Protocol"}</em></p>
          <p className="site-lead">
            Canton Signals is free, open source intelligence for the Canton Network. Explore {siteStats.projects.toLocaleString("en-US")} projects, public code activity, sourced news and institutional research in one place, without a paywall.
          </p>
          <div className="site-ctas">
            <a href="/overview" className="site-btn yellow" {...{ toolname: "explore_canton_intelligence", tooldescription: "Open the free Canton Signals Terminal to explore projects, signals, research and network data." }}>Explore the Terminal</a>
          </div>
          <p className="site-freshness">Homepage updated <time dateTime={HOME_MODIFIED}>December 6, 2026</time></p>
        </div>
      </section>

      <section className="site-sec">
        <div className="site-eyebrow">Why it matters</div>
        <h2 className="site-h2">The most important network in finance is also the hardest to see.</h2>
        <p className="site-answer"><strong>In short:</strong> Canton Signals turns scattered company pages, public repositories, source feeds and official documentation into one free research workspace. Each profile and briefing gives readers a route back to the underlying evidence.</p>
        <p className="site-p">
          Banks, exchanges and asset managers are tokenizing treasuries, equities and funds on Canton. But
          the picture is scattered across press releases, private repos and hundreds of company websites.
          We bring it together — openly, with every claim linked back to its source.
        </p>
        <div className="site-stats">
          <div className="site-stat"><b>{siteStats.projects.toLocaleString("en-US")}</b><span>Projects in the Registry</span></div>
          <div className="site-stat"><b>{siteStats.repositories.toLocaleString("en-US")}</b><span>GitHub Repositories Tracked</span></div>
          <div className="site-stat"><b>{siteStats.developers.toLocaleString("en-US")}</b><span>Developers Identified</span></div>
          <div className="site-stat"><b>{siteStats.analysedRepositories.toLocaleString("en-US")}</b><span>Repositories Analysed</span></div>
        </div>
      </section>

      <section className="site-band">
        <div className="site-sec">
          <div className="site-eyebrow">What you get</div>
          <h2 className="site-h2">Nine lenses on one ecosystem.</h2>
          <ul className="site-grid">
            {PILLARS.map(([n, t, d]) => (
              <li className="site-card" key={n}>
                <span className="site-num">{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
                {n === "09" && <a href="/calendar" className="site-btn ghost">Open Calendar →</a>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="site-sec" aria-labelledby="home-technical">
        <div className="site-eyebrow">Technical foundation</div>
        <h2 className="site-h2" id="home-technical">Key network and platform terms, plainly explained.</h2>
        <p className="site-p">These definitions separate the underlying Canton protocol from the independent intelligence tools published by Infiniti Markets LLC. Follow the documentation links to inspect the primary material rather than relying on a summary alone.</p>
        <div className="site-defs">
          {TECHNICAL_TERMS.map(([term, definition, href, label]) => <article className="site-def" key={term}>
            <h3>{term === "REST and OpenAPI" ? <><abbr title="Representational State Transfer">REST</abbr> and OpenAPI</> : term}</h3>
            <p>{definition}</p>
            <a href={href} {...(href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label} →</a>
          </article>)}
        </div>
        <div className="site-compare-wrap">
          <table className="site-compare">
            <caption>Choose the right Canton Signals tool</caption>
            <thead><tr><th scope="col">Tool</th><th scope="col">Best for</th><th scope="col">Evidence used</th></tr></thead>
            <tbody>{TOOL_COMPARISON.map(([tool, best, evidence, href]) => <tr key={tool}><th scope="row"><a href={href}>{tool}</a></th><td>{best}</td><td>{evidence}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="site-band">
        <div className="site-sec site-methodology">
          <div>
            <div className="site-eyebrow">Methodology</div>
            <h2 className="site-h2">First-party observations, with limits stated.</h2>
            <p className="site-p">Our Registry snapshot records directory presence and public links; it does not by itself prove production deployment. GitHub observations measure visible repository activity, not undisclosed engineering work. Market figures and network totals retain their source and observation date.</p>
            <ul className="site-check-list">
              <li>Company records link to websites, social accounts and public repositories where supplied.</li>
              <li>Signal articles identify the original publisher and preserve relevant figures and dates.</li>
              <li>Research separates sourced facts, modeled calculations and unresolved evidence gaps.</li>
            </ul>
            <p className="site-p"><Link to="/about" className="site-text-link">Read our editorial principles and methodology →</Link></p>
          </div>
          <div>
            <div className="site-eyebrow">Publisher and contact</div>
            <h2 className="site-h2">Infiniti Markets LLC</h2>
            <p className="site-p">Canton Signals is independently owned and published by Infiniti Markets LLC. No project pays for coverage. Corrections, source questions and rights requests are reviewed against the available evidence.</p>
            <p className="site-p">Contact the publisher at <a className="site-text-link" href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a> or read the <Link to="/disclaimer" className="site-text-link">research disclosures</Link>.</p>
            <nav className="site-socials" aria-label="Infiniti Markets and Canton Signals social profiles">
              <a href="https://www.linkedin.com/company/infinitimarkets/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
              <a href="https://x.com/infinitisignals" target="_blank" rel="noopener noreferrer">X</a>
              <a href="https://t.me/infinitimarkets" target="_blank" rel="noopener noreferrer">Telegram</a>
              <a href="https://www.facebook.com/share/1FdPnhs9EP/" target="_blank" rel="noopener noreferrer">Facebook</a>
            </nav>
          </div>
        </div>
      </section>

      <section className="site-sec" aria-labelledby="home-faq">
        <div className="site-eyebrow">Questions</div>
        <h2 className="site-h2" id="home-faq">Frequently asked questions</h2>
        <dl className="site-faq">
          {HOME_FAQ.map(([q, a]) => (
            <div key={q}><dt>{q}</dt><dd>{a}</dd></div>
          ))}
        </dl>
        <div className="site-sources">
          <h3>Primary sources</h3>
          <ul>
            <li><a href="https://docs.canton.network/" target="_blank" rel="noopener noreferrer">Canton Network technical documentation</a></li>
            <li><a href="https://www.canton.network/" target="_blank" rel="noopener noreferrer">Canton Network official website</a></li>
            <li><a href="https://canton.foundation/" target="_blank" rel="noopener noreferrer">Canton Foundation governance and ecosystem resources</a></li>
          </ul>
        </div>
      </section>

      <section className="site-sec">
        <blockquote className="site-quote">
          <p>Intelligence should be <span>shared</span>, not hoarded. The more people who understand Canton, the stronger it becomes.</p>
          <footer>— <cite>Canton Signals editorial principle, Infiniti Markets LLC</cite></footer>
        </blockquote>
        <div className="site-ctas" style={{ justifyContent: "flex-start" }}>
          <Link to="/community" className="site-btn primary">Join the community</Link>
          <Link to="/research" className="site-btn ghost">Explore the research</Link>
          <Link to="/api-docs" className="site-btn ghost">Get a free API key</Link>
        </div>
      </section>
    </SiteLayout>
  );
}
