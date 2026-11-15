import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useRouter } from "@tanstack/react-router";
import { AgentFab } from "@/agent/AgentFab";
import { installBridge, startLegacy, goLegacy } from "./legacy-host";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES } from "./nav";
import "./dashboard.css";
import "./internal-pages.css";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

const LEGACY_PATHS: Record<string, string> = { showcase: "spotlight" };

/** "/app/registry/x?y" -> "registry/x?y" */
function framePath(pathname: string, search: string) {
  const p = pathname.replace(/^\/app\/?/, "").replace(/\/$/, "");
  const seg = p.split("/")[0] ?? "";
  const canon = LEGACY_PATHS[seg] ? LEGACY_PATHS[seg] + p.slice(seg.length) : p;
  return canon + (search || "");
}

/** Native pages handle exactly their list path; sub-pages (readers, decks) still use the legacy view. */
export function isNativePath(pathname: string, search = "") {
  const p = pathname.replace(/^\/app\/?/, "").replace(/\/$/, "");
  if (p === "") return true; // Overview
  // Project profiles are native; the live workspace tabs (?tab=, ?r=, ?new=) still open the legacy research workspace.
  if (/^project\/[^/]+$/.test(p)) return !/[?&](tab|r|new)=/.test(search);
  // Research and spotlight readers, and Infiniti white-paper readers, are native; slide decks stay on the legacy view.
  if (/^research\/[^/]+$/.test(p)) return true;
  if (/^whitepapers\/[^/]+$/.test(p)) return true;
  if (/^repo\/.+/.test(p)) return true; // Repository details
  return NATIVE_PAGES.has(p) || p.startsWith("feed/");
}

/** Dashboard layout: native React sidebar, native pages, and the legacy view for pages not yet ported. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const location = useLocation();
  const native = isNativePath(location.pathname, location.searchStr || "");
  const current = framePath(location.pathname, location.searchStr || "");
  const active = current.startsWith("backtest") ? "index" : current.split(/[/?]/)[0] ?? "";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const [legacyOn, setLegacyOn] = useState(!native);

  useEffect(() => {
    installBridge({ push: (h) => router.history.push(h), replace: (h) => router.history.replace(h) });
    const onToggle = () => {
      if (window.matchMedia("(max-width:1023px)").matches) { setMobileOpen((o) => !o); return; }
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
    router.history.push("/app/" + h.slice(2));
  };

  const go = (key: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setMobileOpen(false);
    const href = "/app" + (key ? "/" + key : "");
    router.history.push(href);
  };

  const navigation = <>
    <div className="ci-side-scroll">
      {NAV_GROUPS.map(([group, items], gi) => <div key={group}>
        {gi > 0 && <hr />}
        {items.map(([key, label]) => <a key={key} href={"/app" + (key ? "/" + key : "")} onClick={go(key)} className={`ci-nav${active === key || (key === "universe" && active === "galaxy") ? " on" : ""}`} aria-current={active === key ? "page" : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NAV_ICONS[key] ?? "" }} />
          <span>{label}</span>
        </a>)}
      </div>)}
    </div>
    <div className="ci-acct"><i>G</i><div><b>Guest</b><span>Connect wallet to sign in</span></div></div>
  </>;

  return (
    <div className={`ci-dash${collapsed ? " collapsed" : ""}${mobileOpen ? " m-open" : ""}`}>
      <style>{"html,body{margin:0;overflow:hidden;background:var(--background)}"}</style>
      <nav className="ci-side" aria-label="Dashboard" inert={collapsed}>
        {navigation}
      </nav>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[min(88vw,320px)] p-0" onCloseAutoFocus={e => { e.preventDefault(); document.querySelector<HTMLElement>('[data-ci="sidebar"]')?.focus(); }}>
          <div className="ci-mobile-side">
            <div className="px-4 pb-2 pt-5"><SheetTitle>Navigation</SheetTitle><SheetDescription className="sr-only">Canton application pages</SheetDescription></div>
            {navigation}
          </div>
        </SheetContent>
      </Sheet>
      <div className="ci-main" id="application-content" tabIndex={-1}>
        {legacyOn && <div ref={hostRef} className="ci-page ci-host" onClick={onHostClick} style={{ display: native ? "none" : undefined }}><main id="view"><p className="lede">Loading…</p></main><div className="tip" id="tip" /></div>}
        {native && <div className="ci-page">{children}</div>}
      </div>
      <AgentFab />
    </div>
  );
}
