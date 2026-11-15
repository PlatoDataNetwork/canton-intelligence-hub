/* Each publish ships this module under a new hashed file name, so tagging the static dashboard files
   with it makes browsers fetch fresh copies after every update instead of reusing stale cached ones. */
const BUILD = (() => { let h = 0; const s = import.meta.url; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); })();
export const withBuild = (url: string) => url + (url.includes("?") ? "&" : "?") + "b=" + BUILD;
/** Loads a static dashboard script + stylesheet once, for widgets mounted natively. */
const loaded = new Map<string, Promise<void>>();
export function loadLegacy(js: string, css?: string) {
  const key = js;
  if (!loaded.has(key)) {
    loaded.set(key, new Promise((resolve, reject) => {
      if (css) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = withBuild(css); document.head.appendChild(l); }
      const s = document.createElement("script");
      s.src = withBuild(js); s.onload = () => resolve(); s.onerror = () => { loaded.delete(key); reject(new Error("load")); };
      document.body.appendChild(s);
    }));
  }
  return loaded.get(key)!;
}
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** Turns legacy "#/path" into the native "/app/path". */
export const hashToApp = (h: string) => "/app/" + h.replace(/^#\/?/, "");
