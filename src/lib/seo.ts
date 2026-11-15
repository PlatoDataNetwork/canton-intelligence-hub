// Canonical host for visitor-facing URLs (links stay on canton.w3ai.io).
export const SITE_URL = "https://canton.w3ai.io";

/** Static public pages that are indexable; shared by the sitemap and canonical tags. */
export const INDEXABLE_PATHS = [
  "/", "/about", "/ecosystem", "/cip-index", "/research", "/feed", "/community", "/disclaimer", "/api-docs",
  "/app", "/app/registry", "/app/research", "/app/spotlight", "/app/whitepapers",
  "/app/calendar", "/app/backtest", "/app/search",
];

/** Readable article pages: self-canonical, but not listed in the static sitemap. */
const ARTICLE = [/^\/feed\/[^/]+$/, /^\/app\/research\/[^/]+$/, /^\/app\/whitepapers\/[^/]+$/, /^\/app\/project\/[^/]+$/];

/** Self-referencing canonical for an indexable path (query string ignored), else null. */
export function canonicalFor(pathname: string | undefined): string | null {
  if (!pathname) return null;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (INDEXABLE_PATHS.includes(p) || ARTICLE.some((r) => r.test(p))) return SITE_URL + p;
  return null;
}
