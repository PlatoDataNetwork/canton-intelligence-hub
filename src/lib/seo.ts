// Canonical host for visitor-facing URLs (links stay on canton.w3ai.io).
export const SITE_URL = "https://canton.w3ai.io";

/** Static public pages that are indexable; shared by the sitemap and canonical tags. */
export const INDEXABLE_PATHS = [
  "/", "/about", "/ecosystem", "/cip-index", "/research", "/feed", "/community", "/disclaimer", "/api-docs",
  "/app", "/app/registry", "/app/research", "/app/spotlight", "/app/whitepapers",
  "/app/calendar", "/app/backtest",
];

/** Readable article pages: self-canonical, but not listed in the static sitemap. */
const ARTICLE = [/^\/feed\/[^/]+$/, /^\/app\/research\/[^/]+$/, /^\/app\/whitepapers\/[^/]+$/, /^\/app\/project\/[^/]+$/];

/** Self-referencing canonical for an indexable path (query string ignored), else null. */
export function canonicalFor(pathname: string | undefined): string | null {
  if (!pathname) return null;
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (p === "/app/search") return SITE_URL + p; // noindex,follow but still self-canonical
  if (INDEXABLE_PATHS.includes(p) || ARTICLE.some((r) => r.test(p))) return SITE_URL + p;
  return null;
}

/** Native white paper readers (keys of DOCS in components/redesign/Content.tsx). */
export const WHITEPAPER_SLUGS = ["canton-network-ecosystem-deep-dive", "canton-index-protocol"];
/** Static article catalogs whose ids open at /app/research/:id. */
export const RESEARCH_CATALOGS = ["core-2026", "editorial-2026", "library-2026", "rwa-2026", "spotlights"];
