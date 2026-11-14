import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useRouter } from "@tanstack/react-router";
import { AgentFab } from "@/agent/AgentFab";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES } from "./nav";
import "./dashboard.css";

const LEGACY_PATHS: Record<string, string> = { showcase: "spotlight" };

/** "/app/registry/x?y" -> "registry/x?y" */
function framePath(pathname: string, search: string) {
  const p = pathname.replace(/^\/app\/?/, "").replace(/\/$/, "");
  const seg = p.split("/")[0] ?? "";
  const canon = LEGACY_PATHS[seg] ? LEGACY_PATHS[seg] + p.slice(seg.length) : p;
  return canon + (search || "");
}

/** Native pages handle exactly their list path; sub-pages (readers, decks) still use the legacy view. */
export function isNativePath(pathname: string) {
  const p = pathname.replace(/^\/app\/?/, "").replace(/\/$/, "");
  return NATIVE_PAGES.has(p) || p.startsWith("feed/");
}

/** Dashboard layout: native React sidebar, native pages, and the legacy view for pages not yet ported. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const location = useLocation();
  const native = isNativePath(location.pathname);
  const current = framePath(location.pathname, location.searchStr || "");
  const active = current.split(/[/?]/)[0] ?? "";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const framePathRef = useRef<string | null>(native ? null : current);
  const [frameSrc, setFrameSrc] = useState<string | null>(native ? null : `/canton/index.html?v=80&embed=1#/${current}`);

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("ci-side") === "1"); } catch { /* storage unavailable */ }
    const onToggle = () => {
      if (window.matchMedia("(max-width:900px)").matches) { setMobileOpen((o) => !o); return; }
      setCollapsed((c) => { try { localStorage.setItem("ci-side", c ? "0" : "1"); } catch { /* ignore */ } return !c; });
    };
    const onClose = () => setMobileOpen(false);
    window.addEventListener("ci:sidebar", onToggle);
    window.addEventListener("ci:close-drawer", onClose);
    return () => { window.removeEventListener("ci:sidebar", onToggle); window.removeEventListener("ci:close-drawer", onClose); };
  }, []);

  // Keep the legacy view on the current page; load it lazily the first time a legacy page opens.
  useEffect(() => {
    if (native) return;
    if (!frameSrc) { framePathRef.current = current; setFrameSrc(`/canton/index.html?v=80&embed=1#/${current}`); return; }
    if (framePathRef.current !== current) {
      framePathRef.current = current;
      frameRef.current?.contentWindow?.postMessage({ type: "ci:cmd", cmd: "go", path: current }, window.location.origin);
    }
  }, [native, current, frameSrc]);

  // Legacy view navigations are mirrored into the address bar (replace: its own hash history already records Back).
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ci:route") return;
      const p = String(e.data.path || "");
      framePathRef.current = p;
      const next = "/app" + (p ? "/" + p : "");
      if (next !== window.location.pathname + window.location.search) router.history.replace(next);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  const go = (key: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setMobileOpen(false);
    const href = "/app" + (key ? "/" + key : "");
    if (!NATIVE_PAGES.has(key) && !native && frameSrc) {
      framePathRef.current = key;
      frameRef.current?.contentWindow?.postMessage({ type: "ci:cmd", cmd: "go", path: key }, window.location.origin);
      router.history.replace(href);
    } else router.history.push(href);
  };

  return (
    <div className={`ci-dash${collapsed ? " collapsed" : ""}${mobileOpen ? " m-open" : ""}`}>
      <style>{"html,body{margin:0;overflow:hidden;background:#0b0b0c}"}</style>
      <nav className="ci-side" aria-label="Dashboard">
        <div className="ci-side-scroll">
          {NAV_GROUPS.map(([group, items], gi) => (
            <div key={group}>
              {gi > 0 && <hr />}
              {items.map(([key, label]) => (
                <a key={key} href={"/app" + (key ? "/" + key : "")} onClick={go(key)} className={`ci-nav${active === key ? " on" : ""}`} aria-current={active === key ? "page" : undefined}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NAV_ICONS[key] ?? "" }} />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          ))}
        </div>
        <div className="ci-acct"><i>G</i><div><b>Guest</b><span>Connect wallet to sign in</span></div></div>
      </nav>
      <div className="ci-scrim" onClick={() => setMobileOpen(false)} />
      <div className="ci-main">
        {frameSrc && <iframe ref={frameRef} className="canton-frame" src={frameSrc} title="Canton Open Intelligence" style={{ visibility: native ? "hidden" : "visible" }} />}
        {native && <div className="ci-page">{children}</div>}
      </div>
      <AgentFab />
    </div>
  );
}
