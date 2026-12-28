/** Old dashboard slugs map here once; navigation, legacy links and catch-all redirects share this table. */
export const DASHBOARD_SLUG_REDIRECTS: Readonly<Record<string, string>> = {
  graph: "mindmap",
  community: "social",
  feed: "signals",
  signal: "signals",
  spotlight: "showcase",
  "index-compare": "index",
  exports: "data-export",
  // Moved into the administrator area.
  seo: "admin/analytics",
  analytics: "admin/analytics",
  "x-data": "admin/x-data",
};

/** Translate dashboard keys without changing public Community or public Feed articles. */
export function dashboardHref(path: string): string {
  const raw = path.replace(/^#\/?/, "").replace(/^\/app(?:\/|$)/, "").replace(/^\//, "");
  if (/^network\/analytics(?=[/?#]|$)/.test(raw)) return "/admin/analytics" + raw.slice("network/analytics".length);
  const [key = ""] = raw.split(/[/?#]/);
  const mapped = key === "project" && raw.length > 8 ? "registry" : DASHBOARD_SLUG_REDIRECTS[key] ?? key;
  return raw ? "/" + mapped + raw.slice(key.length) : "/overview";
}

/** Return the canonical address for an old dashboard path, or null when it is already canonical. */
export function dashboardRedirect(pathname: string): string | null {
  const raw = pathname.replace(/^\/+/, "");
  const next = dashboardHref(raw);
  return next === `/${raw}` ? null : next;
}

/** Preserve filters and anchors when the static feed replaces the browser address. */
export function dashboardLocationHref(path: string, search = "", hash = ""): string {
  const next = dashboardHref(path.replace(/\/$/, ""));
  return next + (next.includes("?") ? "" : search) + (next.includes("#") ? "" : hash);
}

/** Static dashboard renderers retain their original page keys. */
export function dashboardKey(pathname: string): string {
  const path = pathname.replace(/^\/app(?:\/|$)/, "/").replace(/^\//, "").replace(/\/$/, "");
  if (path === "overview") return "";
  return path.replace(/^mindmap(?=[/?]|$)/, "graph").replace(/^registry\/(?=[^/?]+)/, "project/").replace(/^social(?=[/?]|$)/, "community").replace(/^signals?(?=[/?]|$)/, "feed");
}
