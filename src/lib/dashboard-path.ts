/** Translate dashboard keys without changing public Community or public Feed articles. */
export function dashboardHref(path: string): string {
  const raw = path.replace(/^#\/?/, "").replace(/^\/app(?:\/|$)/, "").replace(/^\//, "");
  const [key = ""] = raw.split(/[/?#]/);
  const mapped = key === "community" ? "social" : key === "feed" ? "signal" : key === "spotlight" ? "showcase" : key === "index-compare" ? "index" : key === "data-export" ? "exports" : key === "project" && raw.length > 8 ? "registry" : key;
  return raw ? "/" + mapped + raw.slice(key.length) : "/overview";
}

/** Static dashboard renderers retain their original page keys. */
export function dashboardKey(pathname: string): string {
  const path = pathname.replace(/^\/app(?:\/|$)/, "/").replace(/^\//, "").replace(/\/$/, "");
  if (path === "overview") return "";
  return path.replace(/^registry\/(?=[^/?]+)/, "project/").replace(/^social(?=[/?]|$)/, "community").replace(/^signal(?=[/?]|$)/, "feed");
}
