import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { LangMenu } from "@/components/site/LangMenu";
import { AgentFab } from "@/agent/AgentFab";
import { DISCLOSURE_SHORT } from "@/lib/disclosure";
import { AgentLauncher } from "@/agent/AgentLauncher";
import "@/agent/agent.css";
import "@/components/shell.css";
import "./site-kit.css";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

const HEADER_LINKS = [
  { to: "/about", label: "Mission" },
  { to: "/ecosystem", label: "Ecosystem" },
  { to: "https://canton.index.w3ai.io/", label: "Canton Index", app: true, ext: true },
  { to: "/research", label: "Research" },
  { to: "/feed", label: "Feed" },
  { to: "/intelligence", label: "Intelligence" },
  { to: "/app/calendar", label: "Calendar", app: true },
  { to: "/api-docs", label: "API" },
] as const;

const LINKS = [
  ...HEADER_LINKS.slice(0, 6),
  { to: "/app/community", label: "Community", app: true },
  { to: "/disclaimer", label: "Disclaimer" },
  ...HEADER_LINKS.slice(6),
] as const;

export function SiteLayout({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  // The footer shows one wordmark, recoloured for the active theme.
  const [footerLogo, setFooterLogo] = useState("/partners/infiniti-signals.svg");
  useEffect(() => {
    const read = () => setFooterLogo(document.documentElement.dataset["theme"] === "light" ? "/partners/infiniti-signals-light.svg" : "/partners/infiniti-signals.svg");
    read();
    window.addEventListener("ci:theme-change", read);
    return () => window.removeEventListener("ci:theme-change", read);
  }, []);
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
          <nav className="site-links" aria-label="Website">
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
            <span className="site-pill">
              Genesis <i className="site-dot" />
            </span>
            <a href="/app/feed" className="site-pill">
              Signals <i className="site-dot" />
            </a>
            <LangMenu />
            <span className="site-theme-slot"><ThemeToggle /></span>
            <Button variant="outline" size="icon" type="button" className="site-globe site-burger" aria-label="Open menu" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={18} /></Button>
          </div>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetContent side="right" className="w-[min(90vw,360px)] overflow-y-auto">
              <SheetTitle>Navigation</SheetTitle><SheetDescription className="sr-only">Canton website pages</SheetDescription>
              <nav aria-label="Website mobile" className="mt-6 grid" onClick={e => { if ((e.target as Element).closest("a")) setMenu(false); }}>
                {HEADER_LINKS.map(l => "app" in l ? <a className="flex min-h-11 items-center border-b border-border text-sm text-foreground" key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a> : <Link className="flex min-h-11 items-center border-b border-border text-sm text-foreground" key={l.to} to={l.to} activeProps={{ className: "text-primary" }}>{l.label}</Link>)}
                <Button variant="outline" asChild className="mt-4"><a href="/app/feed">Signals</a></Button>
                <Button asChild className="mt-2"><a href="/app">Dashboard</a></Button>
                <div className="mt-4 flex items-center justify-between"><span className="text-sm text-muted-foreground">Theme</span><ThemeToggle /></div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </header>
      <main id="application-content" tabIndex={-1}>{children}</main>
      <footer className="site-foot">
        <div className="sk-foot">
          <div>
            <img className="sk-foot-logo" src={footerLogo} alt="Infiniti Signals" width={230} height={33} />
            <p>Canton Open Intelligence — free, open and sourced research on the Canton Network.</p>
          </div>
          <div>
            <h4>Dashboard</h4>
            <nav aria-label="Footer dashboard">
              <a href="/app">Overview</a><a href="/app/registry">Registry</a><a href="/app/feed">Signal Feed</a><a href="/app/index">CIP Index</a><a href="/app/whitepapers">Whitepapers</a>
            </nav>
          </div>
          <div>
            <h4>Website</h4>
            <nav aria-label="Footer website" className="sk-foot-cols">
              {LINKS.map((l) =>
                "app" in l ? (
                  <a key={l.to} href={l.to} {...("ext" in l ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a>
                ) : (
                  <Link key={l.to} to={l.to}>{l.label}</Link>
                ),
              )}
            </nav>
          </div>
        </div>
        <div className="sk-foot-legal">
          <h4>DMCA disclaimer</h4>
          <p>{DISCLOSURE_SHORT}</p>
        </div>
        <div className="sk-foot-base">© {new Date().getFullYear()} Canton Open Intelligence · by Infiniti Signals</div>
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
