import { dashboardHref, dashboardKey } from "@/lib/dashboard-path";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useRouter } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AgentFab } from "@/agent/AgentFab";
import TickerTape from "@/cip-protocol/TickerTape";
import { ConstituentPricingOverlay } from "@/cip-protocol/ConstituentPricingOverlay";
import { installBridge, startLegacy, goLegacy } from "./legacy-host";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES, navGroupForKey, navKey } from "./nav";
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
  return NATIVE_PAGES.has(p) || p.startsWith("signal/") || p.startsWith("feed/") || p.startsWith("signals-v2/") || p.startsWith("developers/") || p.startsWith("asset/") || p.startsWith("intelligence/") || p.startsWith("sip-");
}

/** Dashboard layout: native React sidebar, native pages, and the legacy view for pages not yet ported. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const location = useLocation();
  const native = isNativePath(location.pathname);
  const current = framePath(location.pathname, location.searchStr || "");
  const atlasOverview = isAtlasOverview(location.pathname);
  const active = atlasOverview ? '' : navKey(location.pathname.replace(/^\//, "").replace(/^overview$/, ""));
  const activeGroup = navGroupForKey(active);
  const [atlas, setAtlas] = useState<AtlasData | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set([activeGroup]));
  const [mobileOpen, setMobileOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const [legacyOn, setLegacyOn] = useState(!native);
  const [clip, setClip] = useState<string | null>(null);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    setOpenGroups((groups) => groups.has(activeGroup) ? groups : new Set(groups).add(activeGroup));
  }, [activeGroup]);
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

  return (
    <div className={`ci-dash${collapsed ? " collapsed" : ""}${mobileOpen ? " m-open" : ""}`}>
      <style>{"html,body{margin:0;overflow:hidden;background:var(--cardano-navy)}html[data-theme=light],html[data-theme=light] body{background:var(--background)}"}</style>
      <nav className="ci-side" aria-label="Dashboard">
        <div className="ci-side-scroll">
          <div className="mobile-drawer-tools"><HeaderSearch fullWidth dashboard /><div><LangMenu /><ThemeToggle /></div></div>
          {NAV_GROUPS.map(([group, items], gi) => {
            const open = collapsed || openGroups.has(group);
            const groupId = `ci-nav-group-${gi}`;
            return (
              <section key={group} className={`ci-nav-section${items.some(([key]) => key === active) ? " has-active" : ""}`}>
                <button
                  type="button"
                  className="ci-nav-group-toggle"
                  aria-expanded={open}
                  aria-controls={groupId}
                  onClick={() => setOpenGroups((groups) => {
                    const next = new Set(groups);
                    if (next.has(group)) next.delete(group); else next.add(group);
                    return next;
                  })}
                >
                  <span>{group}</span>
                  <small>{items.length}</small>
                  <ChevronRight aria-hidden="true" />
                </button>
                <div id={groupId} className="ci-nav-group-items" hidden={!open}>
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
              </section>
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
        <div className="ci-tape"><ConstituentPricingOverlay><TickerTape /></ConstituentPricingOverlay><MarketAlertsBell /></div>
        {legacyOn && <div ref={hostRef} className="ci-page ci-host" onClick={onHostClick} style={{ display: native ? "none" : undefined }}>
          {current.split('?')[0] === 'github' && <GithubRefresh refresh={async () => { if (!window.refreshGithubStats) throw new Error('GitHub is still loading'); await window.refreshGithubStats(); }} />}
          {atlasOverview && atlas && <EvidenceAtlas data={atlas} onNavigate={(h) => router.history.push(h)} />}
          <main id="view" style={atlasOverview && atlas ? { display: 'none' } : undefined}><div className="loading-slot" data-loading="" /></main><div className="tip" id="tip" /></div>}
        {native && <div className="ci-page">{children}</div>}
      </div>
      <AgentFab />
      {clip && VIDEO_ITEMS[clip] && (
        <IntroVideoOverlay open onClose={() => setClip(null)} src={VIDEO_ITEMS[clip].src} shareUrl={VIDEO_ITEMS[clip].shareUrl} />
      )}
    </div>
  );
}
