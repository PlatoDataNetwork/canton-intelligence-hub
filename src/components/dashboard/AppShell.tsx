import { dashboardHref, dashboardKey } from "@/lib/dashboard-path";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useRouter } from "@tanstack/react-router";
import { AgentFab } from "@/agent/AgentFab";
import TickerTape from "@/cip-protocol/TickerTape";
import { ConstituentPricingOverlay } from "@/cip-protocol/ConstituentPricingOverlay";
import { installBridge, startLegacy, goLegacy } from "./legacy-host";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES, navKey } from "./nav";
import "./dashboard.css";
import EvidenceAtlas from '@/components/evidence-atlas/EvidenceAtlas';
import { readOverview } from '@/components/evidence-atlas/overview-adapter';
import type { AtlasData } from '@/components/evidence-atlas/data';
import { isAtlasOverview } from '@/components/evidence-atlas/overview-routes';
import { GithubRefresh } from './GithubRefresh';
import { MarketAlertsBell } from './MarketAlertsBell';
import { IntroVideoOverlay } from "@/components/site/IntroVideo";
import teaserVideo from "@/assets/canton-signals-intro-1080.mp4.asset.json";
import deepdiveVideo from "@/assets/canton-deepdive.mp4.asset.json";
import { HeaderSearch } from "@/components/site/HeaderSearch";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { LangMenu } from "@/components/site/LangMenu";
import { DocumentActions } from "./DocumentActions";
import { Power25Mount } from "./Power25";
import { SnapshotFreshness } from "@/components/site/SnapshotFreshness";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Sidebar entries that play a video in place instead of opening a page. */
const VIDEO_ITEMS: Record<string, { src: string; shareUrl: string }> = {
  teaser: { src: teaserVideo.url, shareUrl: "https://canton.w3ai.io/video" },
  deepdive: { src: deepdiveVideo.url, shareUrl: "https://canton.w3ai.io/deepdive" },
};

/** Browser addresses map back to the static dashboard's original keys. */
function framePath(pathname: string, search: string) {
  return dashboardKey(pathname) + (search || "");
}

/** Native pages handle exactly their list path; sub-pages (readers, decks) still use the legacy view. */
export function isNativePath(pathname: string) {
  const p = pathname.replace(/^\//, "").replace(/\/$/, "");
  return NATIVE_PAGES.has(p) || p.startsWith("signals/") || p.startsWith("signal/") || p.startsWith("feed/") || p.startsWith("signals-v2/") || p.startsWith("developers/") || p.startsWith("asset/") || p.startsWith("intelligence/") || p.startsWith("sip-");
}

const NAV_LABELS = new Map(NAV_GROUPS.flatMap(([, items]) => items));
const PAGE_HEADINGS: Record<string, string> = { "": "Canton Ecosystem Overview", backtest: "CIPX Basket Backtesting", "cipx-index": "CIPX Index", index: "CIPX Index", whitepapers: "Canton Network Whitepapers", research: "Canton Network Research", showcase: "Canton Company Showcase", calendar: "Canton Calendar", registry: "Canton Project Registry", "network/analytics": "Analytics" };

/** Fallback main heading for crawlers: shown only until the page renders its own H1. */
function PageHeading({ pageKey }: { pageKey: string }) {
  const [own, setOwn] = useState(false);
  const [ownH2, setOwnH2] = useState(false);
  useEffect(() => {
    const check = () => {
      setOwn(document.querySelectorAll(".ci-main h1:not(.ci-fallback-h1)").length > 0);
      setOwnH2(document.querySelectorAll(".ci-main h2:not(.ci-fallback-h2)").length > 0);
    };
    check();
    const observer = new MutationObserver(check);
    const root = document.querySelector(".ci-main");
    if (root) observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pageKey]);
  const seg = pageKey.split(/[/?]/)[0] ?? "";
  const text = PAGE_HEADINGS[pageKey] ?? PAGE_HEADINGS[seg] ?? `${NAV_LABELS.get(seg) ?? seg.replace(/-/g, " ")} — Canton Signals`;
  if (own && ownH2) return null;
  return <>
    {!own && <h1 className="ci-fallback-h1 sr-only">{text}</h1>}
    {!ownH2 && <h2 className="ci-fallback-h2 sr-only">{text}: live data and analysis</h2>}
  </>;
}

/** Dashboard layout: native React sidebar, native pages, and the legacy view for pages not yet ported. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const location = useLocation();
  const native = isNativePath(location.pathname);
  const current = framePath(location.pathname, location.searchStr || "");
  const atlasOverview = isAtlasOverview(location.pathname);
  const active = atlasOverview ? '' : navKey(location.pathname.replace(/^\//, "").replace(/^overview$/, ""));
  const [atlas, setAtlas] = useState<AtlasData | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Record<string, boolean>>({});
  const [mobileOpen, setMobileOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const [legacyOn, setLegacyOn] = useState(!native);
  const [clip, setClip] = useState<string | null>(null);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobileOpen]);

  useEffect(() => {
    if (!atlasOverview || !hostRef.current) return;
    const view = hostRef.current.querySelector<HTMLElement>('#view');
    if (!view) return;
    // Read the dashboard's own Overview calculations; late market fields re-read automatically.
    let last = '';
    const sync = () => { const d = readOverview(view); if (!d) return; const key = JSON.stringify(d); if (key !== last) { last = key; setAtlas(d); } };
    const observer = new MutationObserver(sync);
    observer.observe(view, { childList: true, subtree: true, characterData: true });
    sync();
    return () => { observer.disconnect(); setAtlas(null); };
  }, [atlasOverview, legacyOn]);

  useEffect(() => {
    installBridge({ push: (h) => router.history.push(h), replace: (h) => router.history.replace(h) });
    const onToggle = () => {
      if (window.matchMedia("(max-width:900px), (max-height:500px) and (pointer:coarse)").matches) { setMobileOpen((o) => !o); return; }
      setCollapsed((c) => { try { localStorage.setItem("ci-side", c ? "0" : "1"); } catch { /* ignore */ } return !c; });
    };
    try { setCollapsed(localStorage.getItem("ci-side") === "1"); } catch { /* storage unavailable */ }
    try {
      const saved = localStorage.getItem("ci-side-sections");
      if (saved) setClosedGroups(JSON.parse(saved) as Record<string, boolean>);
    } catch { /* storage unavailable */ }
    const onClose = () => setMobileOpen(false);
    window.addEventListener("ci:sidebar", onToggle);
    window.addEventListener("ci:close-drawer", onClose);
    return () => { window.removeEventListener("ci:sidebar", onToggle); window.removeEventListener("ci:close-drawer", onClose); };
  }, [router]);

  // Legacy pages render in-page; start the static dashboard the first time one opens.
  useEffect(() => {
    if (native) return;
    if (!legacyOn) { setLegacyOn(true); return; }
    if (hostRef.current) { startLegacy(current, hostRef.current); goLegacy(current); }
  }, [native, current, legacyOn]);

  // Old in-dashboard "#/path" links become normal /app navigation.
  const onHostClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const h = a?.getAttribute("href");
    if (!h || !h.startsWith("#/") || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    router.history.push(dashboardHref(h));
  };

  const go = (key: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setMobileOpen(false);
    const href = dashboardHref(key);
    router.history.push(href);
  };

  const toggleGroup = (group: string) => {
    setClosedGroups((prev) => {
      const next = { ...prev, [group]: !prev[group] };
      try { localStorage.setItem("ci-side-sections", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  return (
    <div className={`ci-dash${collapsed ? " collapsed" : ""}${mobileOpen ? " m-open" : ""}`}>
      <style>{"html,body{margin:0;overflow:hidden;background:#0b0b0c}html[data-theme=light],html[data-theme=light] body{background:#f6f6f2}"}</style>
      <nav id="dashboard-menu" className="ci-side" aria-label="Dashboard">
        <div className="ci-side-toggle-row">
          <Button variant="ghost" size="icon" className="ci-side-toggle"
            aria-label={collapsed ? "Expand left menu" : "Collapse left menu"}
            title={collapsed ? "Expand left menu" : "Collapse left menu"}
            aria-expanded={!collapsed} aria-controls="dashboard-menu"
            onClick={() => {
              setCollapsed((value) => {
                const next = !value;
                try { localStorage.setItem("ci-side", next ? "1" : "0"); } catch { /* storage unavailable */ }
                return next;
              });
            }}>
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </Button>
        </div>
        <div className="ci-side-scroll">
          <div className="mobile-drawer-tools"><HeaderSearch fullWidth dashboard /><div><LangMenu /><ThemeToggle /></div></div>
          {NAV_GROUPS.map(([group, items], gi) => {
            const isOpen = collapsed || !closedGroups[group];
            const hasActive = items.some(([key]) => active === key);
            const secId = `ci-sec-${gi}`;
            return (
              <div key={group} className={`ci-sec${isOpen ? " open" : ""}${hasActive ? " has-active" : ""}`}>
                {gi > 0 && <hr />}
                <button type="button" className="ci-sec-head" aria-expanded={isOpen} aria-controls={secId} onClick={() => toggleGroup(group)}>
                  <span>{group}</span>
                  <svg className="ci-sec-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {isOpen && (
                  <div id={secId} className="ci-sec-items">
                    {items.map(([key, label]) => (
                      VIDEO_ITEMS[key] ? (
                        <button key={key} type="button" onClick={() => { setMobileOpen(false); setClip(key); }} title={label} className="ci-nav">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NAV_ICONS[key] ?? "" }} />
                          <span>{label}</span>
                        </button>
                      ) : (
                        <a key={key} href={dashboardHref(key)} onClick={go(key)} title={label} className={`ci-nav${active === key ? " on" : ""}`} aria-current={active === key ? "page" : undefined}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NAV_ICONS[key] ?? "" }} />
                          <span>{label}</span>
                        </a>
                      )
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="ci-side-drag" role="separator" aria-orientation="vertical" aria-label="Drag to collapse or expand the menu" title="Drag to collapse or expand"
          onPointerDown={(e) => {
            const x0 = e.clientX; const el = e.currentTarget; el.setPointerCapture(e.pointerId);
            const up = (ev: PointerEvent) => {
              el.removeEventListener("pointerup", up);
              const dx = ev.clientX - x0;
              const next = dx < -30 ? true : dx > 30 ? false : null;
              if (next !== null) { setCollapsed(next); try { localStorage.setItem("ci-side", next ? "1" : "0"); } catch { /* ignore */ } }
            };
            el.addEventListener("pointerup", up);
          }} />
        <div className="ci-acct"><i>G</i><div><b>Guest</b><span>Free Forever</span></div></div>
      </nav>
      <div className="ci-scrim" onClick={() => setMobileOpen(false)} />
      <div className="ci-main">
        <PageHeading pageKey={active} />
        <div className="ci-tape"><ConstituentPricingOverlay><TickerTape /></ConstituentPricingOverlay><MarketAlertsBell /></div>
        {legacyOn && <div ref={hostRef} className="ci-page ci-host" onClick={onHostClick} style={{ display: native ? "none" : undefined }}>
          {current.split('?')[0] === '' || current.split('?')[0] === 'overview' ? <SnapshotFreshness className="sub" /> : null}
          {current.split('?')[0] === 'github' && <GithubRefresh refresh={async () => { if (!window.refreshGithubStats) throw new Error('GitHub is still loading'); await window.refreshGithubStats(); }} />}
          {atlasOverview && atlas && <EvidenceAtlas data={atlas} onNavigate={(h) => router.history.push(h)} />}
          <main id="view" style={atlasOverview && atlas ? { display: 'none' } : undefined}><div className="loading-slot" data-loading="" /></main><div className="tip" id="tip" /></div>}
        {native && <div className="ci-page">{children}</div>}
      </div>
      <AgentFab />
      <DocumentActions path={location.pathname} />
      <Power25Mount path={location.pathname} />
      {clip && VIDEO_ITEMS[clip] && (
        <IntroVideoOverlay open onClose={() => setClip(null)} src={VIDEO_ITEMS[clip].src} shareUrl={VIDEO_ITEMS[clip].shareUrl} />
      )}
    </div>
  );
}
