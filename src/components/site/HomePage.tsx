import { Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import hero from "@/assets/infinity-mark.webp.asset.json";
import homeImages from '../../../public/media/home.json';
import { responsiveSource, type ImageCatalog } from '@/lib/responsive-image';
import { useState } from 'react';
import siteStats from '../../../public/canton/data/site-stats.json';

// Absolute: external hosts (canton.w3ai.io) proxy pages but not the asset path.
export const HERO_URL = `https://canton-ecosystem-compass.lovable.app${hero.url}`;
const HOME = homeImages as ImageCatalog;
export const DESKTOP_HERO = responsiveSource(HOME['/home-background'], '100vw', HERO_URL);
export const MOBILE_HERO = responsiveSource(HOME['/home-background-mobile'], '100vw', HERO_URL);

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

/** Visible home FAQ; the home route publishes the same questions as FAQPage data. */
export const HOME_FAQ: Array<[string, string]> = [
  ["What is Canton Signals?", "Canton Signals is a free, open intelligence site for the Canton Network. It maps more than 750 ecosystem projects, tracks their public GitHub code and publishes sourced news briefings and research."],
  ["What is the Canton Network?", "The Canton Network is a privacy-enabled public blockchain built for regulated finance, where banks, exchanges and asset managers tokenize and settle real-world assets such as treasuries, funds and equities."],
  ["Who publishes Canton Signals?", "Canton Signals is owned and published by Infiniti Markets LLC. Every article links back to its original source, and correction or rights requests go to Infiniiti@w3ai.io."],
  ["Is Canton Signals free to use?", "Yes. The Project Registry, Signal Feed, research library and a public API with a free key are open to everyone, with no paywall and no account required to read."],
  ["What is the CIPX Index?", "CIPX, the Canton Index Protocol, is a daily-rebalanced reference basket that holds Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%."],
];

/** The Home page body; `/video` renders it with the intro video already open. */
export function HomePage({ video = false, videoSrc, videoShareUrl }: { video?: boolean; videoSrc?: string | undefined; videoShareUrl?: string | undefined }) {
  const navigate = useNavigate();
  const [imageReady, setImageReady] = useState(false);
  return (
    <SiteLayout initialVideo={video} onVideoClose={video ? () => { void navigate({ to: "/" }); } : undefined} videoSrc={videoSrc} videoShareUrl={videoShareUrl}>
      <section className="site-hero">
        <picture className={`site-hero-image${imageReady ? ' ready' : ''}`} aria-hidden="true">
          <source media="(max-width: 720px)" type="image/webp" srcSet={MOBILE_HERO.srcSet} sizes="100vw" />
          <img {...DESKTOP_HERO} alt="Canton Signals infinity mark over a dark network background" loading="eager" decoding="async" fetchPriority="high"
            onLoad={() => setImageReady(true)} ref={(image) => { if (image?.complete && image.naturalWidth > 0) setImageReady(true); }} />
        </picture>
        <div>
          <span className="site-badge"><i className="site-dot" /> Open to Everyone. Free Forever.</span>
          {video
            ? <h1 className="site-h1">Canton Signals <br /><em>Intro Video</em></h1>
            : <h1 className="site-h1">Canton Signals <br /><em>Open Source Intelligence</em></h1>}
          <p className="site-lead">
            Canton is where the world's institutions are quietly putting real assets on-chain. Canton Signals turns that ecosystem into something anyone can explore, understand and build on.
          </p>
          <div className="site-ctas">
            <a href="/overview" className="site-btn yellow">Explore the Terminal</a>
          </div>
        </div>
      </section>

      <section className="site-sec">
        <div className="site-eyebrow">Why it matters</div>
        <h2 className="site-h2">The most important network in finance is also the hardest to see.</h2>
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
          <div className="site-grid">
            {PILLARS.map(([n, t, d]) => (
              <div className="site-card" key={n}>
                <span className="site-num">{n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
                {n === "09" && <a href="/calendar" className="site-btn ghost">Open Calendar →</a>}
              </div>
            ))}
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
        <p className="site-p">
          Sources: the <a href="https://www.canton.network/" target="_blank" rel="noopener noreferrer">Canton Network</a> and the{" "}
          <a href="https://canton.foundation/" target="_blank" rel="noopener noreferrer">Canton Foundation</a> official websites.
        </p>
      </section>

      <section className="site-sec">
        <p className="site-quote">
          Intelligence should be <span>shared</span>, not hoarded. The more people who understand Canton,
          the stronger it becomes.
        </p>
        <div className="site-ctas" style={{ justifyContent: "flex-start" }}>
          <Link to="/community" className="site-btn primary">Join the community</Link>
          <Link to="/research" className="site-btn ghost">Explore the research</Link>
        </div>
      </section>
    </SiteLayout>
  );
}
