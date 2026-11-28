import { signalPath } from "@/lib/signal-path";
/** Loads a static dashboard script + stylesheet once, for widgets mounted natively. */
const loaded = new Map<string, Promise<void>>();
export function loadLegacy(js: string, css?: string) {
  const key = js;
  if (!loaded.has(key)) {
    loaded.set(key, new Promise((resolve, reject) => {
      if (css) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = css; document.head.appendChild(l); }
      const s = document.createElement("script");
      s.src = js; s.onload = () => resolve(); s.onerror = () => { loaded.delete(key); reject(new Error("load")); };
      document.body.appendChild(s);
    }));
  }
  return loaded.get(key)!;
}
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Turns legacy "#/path" into the native "/app/path". */
export const hashToApp = (h: string) => "/app/" + signalPath(h.replace(/^#\/?/, ""));
