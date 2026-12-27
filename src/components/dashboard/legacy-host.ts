import { EXPORT_DISCLOSURE } from "@/lib/public-api/export-disclosure";
import { dashboardHref } from "@/lib/dashboard-path";
import { EXPLORER_SCRIPT } from "@/lib/explorer-script";
/**
 * Runs the static dashboard (public/canton/*.js) inside the /app document instead of an iframe.
 * Its scripts read/write routes through window.CIH; here CIH maps "#/path" to "/app/path".
 */
import { loadGithubSnapshot, applyGithubSnapshot } from "@/research/github-snapshot";
import { startFeedRefresh } from "@/lib/feed-refresh";
import { installPageHeadHtml } from "@/components/site/page-head-html";

installPageHeadHtml();
type Nav = { push: (href: string) => void; replace: (href: string) => void };
type CIHT = { host: boolean; hash: string; replace: (v: string) => void; quiet: (v: string) => void; listen: (f: () => void) => void; abs: (u: string) => string; scroller: HTMLElement | null };
declare global { interface Window { CIH?: CIHT; CantonGithubStats?: { load: typeof loadGithubSnapshot; apply: typeof applyGithubSnapshot }; refreshGithubStats?: () => Promise<void> } }

const SCRIPTS = ["images-data.js?v=2", "images.js?v=2", "research.config.js?v=2", "research.js?v=5", "embeddable.js?v=1", "company.js?v=118", "feed.js?v=75", "math/katex.min.js", "pdf.js?v=10", "whitepaper.js?v=22", "deck.js?v=17", "universe.js?v=dna7", EXPLORER_SCRIPT, "cip-chart.js?v=2", "cip-nav.js?v=2", "canton-index.js?v=15", "calendar.js?v=6", "app.js?v=84", "controls.js"];
const STYLES = ["host.css?v=41", "research-figures.css?v=9", "math/katex.min.css", "cip-chart.css?v=4", "calendar.css?v=3"];

let current = "";
let listeners: Array<() => void> = [];
let nav: Nav | null = null;
let started = false;

const toApp = dashboardHref;

/**
 * Loads the PDF exporter on demand. After a redeploy an open tab may still
 * reference an old, deleted chunk ("Importing a module script failed."), so
 * retry once, then reload the page once to pick up the current build.
 */
async function loadPdfExport() {
  try {
    return await import("@/lib/pdf-export");
  } catch (first) {
    await new Promise((r) => setTimeout(r, 400));
    try {
      return await import("@/lib/pdf-export");
    } catch {
      const key = "canton-pdf-chunk-reload";
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw first;
    }
  }
}

/** Defines the host bridge; safe to call repeatedly. */
export function installBridge(n: Nav) {
  window.CantonGithubStats = { load: loadGithubSnapshot, apply: applyGithubSnapshot };
  (window as unknown as { CantonFeedRefresh: typeof startFeedRefresh }).CantonFeedRefresh = startFeedRefresh;
  // Direct PDF export for the static research/deck scripts (loaded on demand).
  (window as unknown as { CantonPdfExport?: () => Promise<typeof import("@/lib/pdf-export")> }).CantonPdfExport = loadPdfExport;
  (window as Window & { CantonResearchDisclosure?: string }).CantonResearchDisclosure = EXPORT_DISCLOSURE;
  nav = n;
  if (window.CIH?.host) return;
  window.CIH = {
    host: true,
    get hash() { return "#/" + current; },
    set hash(v: string) { nav?.push(toApp(v)); },
    replace(v: string) { nav?.replace(toApp(v)); },
    quiet(v: string) { const next = toApp(v); current = v.replace(/^#\/?/, ""); if (window.location.pathname + window.location.search !== next) window.history.replaceState(window.history.state, "", next); },
    listen(f: () => void) { listeners.push(f); },
    abs(u: string) { return /^(https?:|\/)/.test(u) ? u : "/canton/" + u; },
    scroller: null,
  };
}

const load = (src: string) => new Promise<void>((resolve, reject) => {
  const s = document.createElement("script");
  s.src = "/canton/" + src; s.async = false; s.onload = () => resolve(); s.onerror = () => reject(new Error(src));
  document.body.appendChild(s);
});

/** Loads the dashboard scripts once; app.js renders the current path when its data is ready. */
export function startLegacy(path: string, scroller: HTMLElement) {
  current = path;
  if (!window.CIH) return;
  window.CIH.scroller = scroller;
  if (started) { if (listeners.length) listeners.forEach((f) => f()); return; }
  started = true;
  for (const href of STYLES) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/canton/" + href; document.head.appendChild(l); }
  // async=false keeps execution order while all files download in parallel.
  Promise.all(SCRIPTS.map(load)).catch(() => {
    const v = document.getElementById("view");
    if (v) v.innerHTML = '<h1>Dashboard not loaded</h1><p class="lede">Refresh the page to try again.</p>';
  });
}

/** Re-renders the legacy view for a new path (no-op until app.js has registered its router). */
export function goLegacy(path: string) {
  if (path === current && started) return;
  current = path;
  listeners.forEach((f) => f());
}
