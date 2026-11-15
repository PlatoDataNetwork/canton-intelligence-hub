import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { LangMenu } from "@/components/site/LangMenu";
import { AgentButton } from "@/agent/AgentButton";
import { AgentFab } from "@/agent/AgentFab";
import { AgentLauncher } from "@/agent/AgentLauncher";
import "@/agent/agent.css";

const HEADER_LINKS = [
  { to: "/about", label: "Mission" },
  { to: "/ecosystem", label: "Ecosystem" },
  { to: "https://canton.index.w3ai.io/", label: "Canton Index", app: true, ext: true },
  { to: "/research", label: "Research" },
  { to: "/app/calendar", label: "Calendar", app: true },
  { to: "/api-docs", label: "API" },
] as const;

const LINKS = [
  ...HEADER_LINKS.slice(0, 5),
  { to: "/app/community", label: "Community", app: true },
  { to: "/disclaimer", label: "Disclaimer" },
  { to: "/genesis", label: "Genesis Access" },
  ...HEADER_LINKS.slice(5),
] as const;

export function SiteLayout({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="site">
      <header className="site-nav">
        <div className="site-nav-in">
          <div className="site-id">
            <a
              href="/"
              className="site-partner notranslate"
              translate="no"
              aria-label="Infiniti Signals — home"
            >
              <img className="logo-dark" src="/partners/infiniti-signals.svg" alt="Infiniti Signals" width={174} height={25} />
              <img className="logo-light" src="/partners/infiniti-signals-light.svg" alt="" aria-hidden="true" width={174} height={25} />
            </a>
          </div>
          <nav className="site-links">
            {HEADER_LINKS.map((l) =>
              "app" in l ? (
                <a key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {l.label}
                </a>
              ) : (
                <Link key={l.to} to={l.to} activeProps={{ className: "active" }}>
                  {l.label}
                </Link>
              ),
            )}
          </nav>
          <div className="site-actions">
            <a href="/app/feed" className="site-pill">
              Canton Feed <i className="site-dot" />
            </a>
            <a href="/app" className="site-pill">
              Dashboard <i className="site-dot" />
            </a>
            <AgentButton />
            <LangMenu />
            <span className="site-theme-slot"><ThemeToggle /></span>
            <button type="button" className="site-globe site-burger" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              {menu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
          {menu && (
            <nav className="site-drawer" onClick={(e) => (e.target as Element).closest("a") && setMenu(false)}>
              {HEADER_LINKS.map((l) =>
                "app" in l ? <a key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a> : <Link key={l.to} to={l.to} activeProps={{ className: "active" }}>{l.label}</Link>,
              )}
              <div className="site-drawer-pills">
                <a href="/app/feed" className="site-pill">Canton Feed <i className="site-dot" /></a>
                <a href="/app" className="site-pill">Dashboard <i className="site-dot" /></a>
              </div>
              <div className="site-drawer-theme">Theme <ThemeToggle /></div>
            </nav>
          )}
        </div>
      </header>
      <main>{children}</main>
      <footer className="site-foot">
        <div className="site-foot-in">
          <span>© {new Date().getFullYear()} Canton Open Intelligence · by Infiniti Signals</span>
          <nav>
            {LINKS.map((l) =>
              "app" in l ? (
                <a key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a>
              ) : (
                <Link key={l.to} to={l.to}>{l.label}</Link>
              ),
            )}
            <a href="/app">Dashboard</a>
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
    ],
  };
}
