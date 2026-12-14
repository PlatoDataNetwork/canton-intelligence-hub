import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { LangMenu } from "@/components/site/LangMenu";
import { AgentFab } from "@/agent/AgentFab";
import { AgentLauncher } from "@/agent/AgentLauncher";
import { BrandMark } from "@/components/BrandMark";
import { HeaderSearch } from "@/components/site/HeaderSearch";
import { HeaderVoucher } from "@/components/dashboard/VoucherOrb";
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import { SignalsIcon, IndexIcon, ShowcaseIcon, RegistryIcon, MediaIcon, TabletExtraLinks } from "@/components/site/header-icons";
import "@/agent/agent.css";
import { useScrollMotion } from "@/components/site/useScrollMotion";
import { Button } from "@/components/ui/button";
import { MOBILE_HEADER_ACTIONS } from "@/components/mobile/mobile-navigation";
import { MENU_SECTIONS } from "@/components/site/menu-navigation";

const HEADER_LINKS = [
  { to: "/about", label: "About" },
  { to: "/index", label: "CIPX Index", app: true },
  { to: "/research", label: "Research" },
  { to: "/signals", label: "Intelligence" },
  { to: "/api", label: "API" },
] as const;

const LINKS = [
  ...HEADER_LINKS.slice(0, 4),
  { to: "/blog", label: "Blog" },
  { to: "/projects", label: "Projects" },
  { to: "/signals", label: "Signals", app: true },
  { to: "/calendar", label: "Calendar", app: true },
  { to: "/community", label: "Community" },
  { to: "/disclaimer", label: "Disclaimer" },
  ...HEADER_LINKS.slice(4),
] as const;

export function SiteLayout({ children, initialVideo = false, onVideoClose, videoSrc, videoShareUrl }: { children: ReactNode; initialVideo?: boolean; onVideoClose?: (() => void) | undefined; videoSrc?: string | undefined; videoShareUrl?: string | undefined }) {
  const [menu, setMenu] = useState(false);
  const [video, setVideo] = useState(initialVideo);
  const { pathname } = useLocation();
  useEffect(() => { setMenu(false); }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  useScrollMotion();
  return (
    <div className="site">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-nav">
        <div className="site-nav-in">
          <div className="site-id">
            <a
              href="/"
              className="site-partner notranslate"
              translate="no"
              aria-label="Canton Signals — home"
              title="Canton Signals — home"
            >
              <BrandMark />
            </a>
          </div>
          <div className="site-actions">
            <a href="/signals" className="site-pill">
              Signals <i className="site-dot" />
            </a>
            <span className="site-pill">
              Genesis <i className="site-dot" />
            </span>
            <button type="button" className="site-pill" data-ow-agent="" aria-haspopup="dialog" aria-expanded={false} title="Ask the Canton Agent">
              Agent <i className="site-dot" />
            </button>
            <a href="/signals" className="site-icon-btn" data-tablet-action="" aria-label="Signals" title="Signals">{SignalsIcon}</a>
            <a href="/index" className="site-icon-btn" data-tablet-action="" aria-label="CIPX Index" title="CIPX Index">{IndexIcon}</a>
            <a href="/showcase" className="site-icon-btn" data-tablet-action="" aria-label="Company Showcase" title="Company Showcase">{ShowcaseIcon}</a>
            <a href="/registry" className="site-icon-btn" data-tablet-action="" aria-label="Project Registry" title="Project Registry">{RegistryIcon}</a>
            <TabletExtraLinks className="site-icon-btn" />
            <Button variant="ghost" size="icon" className="site-icon-btn site-media-btn" data-tablet-action="" aria-label="Play the Canton Signals intro video" title="Watch the Canton Signals intro" onClick={() => setVideo(true)}>{MediaIcon}</Button>
            <span className="site-lang-slot" data-mobile-action={MOBILE_HEADER_ACTIONS[0]}><LangMenu /></span>
            <span className="site-search-slot" data-tablet-action=""><HeaderSearch compact /></span>
            <span className="site-theme-slot" data-mobile-action={MOBILE_HEADER_ACTIONS[1]}><ThemeToggle /></span>
            <span className="site-orb-slot"><HeaderVoucher /></span>
            <Button variant="ghost" size="icon" className="site-globe site-burger" data-mobile-action={MOBILE_HEADER_ACTIONS[2]} aria-label={menu ? "Close menu" : "Open menu"} aria-controls="site-menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              {menu ? <X size={18} /> : <Menu size={18} />}
            </Button>
          </div>
        </div>
      </header>
      <IntroVideoOverlay open={video} onClose={() => { setVideo(false); onVideoClose?.(); }} src={videoSrc} shareUrl={videoShareUrl} />
      {menu && (
        <>
          <div className="site-drawer-backdrop" aria-hidden="true" onClick={() => setMenu(false)} />
          <nav id="site-menu" className="site-drawer" aria-label="Main menu" onClick={(e) => (e.target as Element).closest("a") && setMenu(false)}>
              <div onClick={(e) => e.stopPropagation()}>
                <HeaderSearch fullWidth />
              </div>
              {MENU_SECTIONS.map((section) => (
                <section key={section.label} className="site-drawer-group" aria-label={section.label}>
                  <h2 className="site-drawer-head">{section.label}</h2>
                  {section.links.map((l) => <a key={l.to} href={l.to} className={pathname === l.to ? "active" : undefined} aria-current={pathname === l.to ? "page" : undefined}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: l.icon }} /><span>{l.label}</span></a>)}
                </section>
              ))}
          </nav>
        </>
      )}
      <main id="main-content">{children}</main>
      <footer className="site-foot">
        <div className="site-foot-in">
          <span>© {new Date().getFullYear()} Canton Signals · Owned and published by Infiniti Markets LLC</span>
          <nav>
            {LINKS.map((l) =>
              "app" in l ? (
                <a key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a>
              ) : (
                <Link key={l.to} to={l.to}>{l.label}</Link>
              ),
            )}
            <a href="/overview">Dashboard</a>
          </nav>
        </div>
      </footer>
      <AgentLauncher />
      <AgentFab />
    </div>
  );
}

export function meta(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
  };
}
