import { withBuild } from "./LegacyMount";
import { disclosureCsvRows, disclosureMarkdown, printWithDisclosure } from "@/lib/disclosure";
/**
 * Runs the static dashboard (public/canton/*.js) inside the /app document instead of an iframe.
 * Its scripts read/write routes through window.CIH; here CIH maps "#/path" to "/app/path".
 */
import { toHtml } from "@/lib/markdown";

type Nav = { push: (href: string) => void; replace: (href: string) => void };
type CIHT = { host: boolean; hash: string; replace: (v: string) => void; quiet: (v: string) => void; listen: (f: () => void) => void; abs: (u: string) => string; scroller: HTMLElement | null };
declare global { interface Window { CIH?: CIHT; CIMarkdown?: { toHtml: typeof toHtml } } }

const SCRIPTS = ["analytics.js?v=1", "research.config.js?v=2", "research.js?v=7", "embeddable.js?v=1", "company.js?v=108", "feed.js?v=30", "math/katex.min.js", "whitepaper.js?v=12", "deck.js?v=4", "universe.js?v=orb3", "explorer.js?v=8", "cip-chart.js?v=2", "cip-nav.js?v=2", "canton-index.js?v=13", "calendar.js?v=4", "app.js?v=57"];
const STYLES = ["host.css?v=3", "math/katex.min.css", "cip-chart.css?v=4", "calendar.css?v=3"];

let current = "";
let listeners: Array<() => void> = [];
let nav: Nav | null = null;
let started = false;

const toApp = (h: string) => { const p = h.replace(/^#\/?/, ""); return "/app" + (p ? "/" + p : ""); };

/** Defines the host bridge; safe to call repeatedly. */
export function installBridge(n: Nav) {
  nav = n;
  window.CIMarkdown = { toHtml };
  (window as unknown as { CIDisclosure: unknown }).CIDisclosure = { markdown: disclosureMarkdown, csvRows: disclosureCsvRows, print: printWithDisclosure };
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
  s.src = withBuild("/canton/" + src); s.async = false; s.onload = () => resolve(); s.onerror = () => reject(new Error(src));
  document.body.appendChild(s);
});

/** Loads the dashboard scripts once; app.js renders the current path when its data is ready. */
export function startLegacy(path: string, scroller: HTMLElement) {
  current = path;
  const bridge = window.CIH;
  if (!bridge) return;
  bridge.scroller = scroller;
  if (started) { if (listeners.length) listeners.forEach((f) => f()); return; }
  started = true;
  for (const href of STYLES) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = withBuild("/canton/" + href); document.head.appendChild(l); }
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
