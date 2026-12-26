/**
 * PER-SITE FILE: each site keeps its own copy with its own values.
 * Everything that differs between the sites (address, page list) lives here so the shared
 * files (src/lib/sitemap-content.ts, src/lib/site-locales.ts, the sitemap routes…) stay
 * byte-identical in every repo and can be copied across as they are. No imports here.
 */
export const SITE_URL = "https://canton.w3ai.io";

// Public, indexable pages that answer 200 without a redirect. Add new public pages here.
// Search results (/search) and redirecting aliases (/exports → /data-export) stay out.
export const SITE_PAGE_PATHS: readonly string[] = [
  "/", "/media", "/video/canton-intokenization-2min", "/video/canton-in-tokenization", "/video/deepdive", "/video/teaser", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/signals", "/blog", "/projects",
  "/overview", "/registry", "/whitepapers", "/calendar", "/backtest", "/social", "/rewards", "/index",
  "/developers", "/dev-fund", "/validators", "/api", "/adoption", "/analyst", "/coverage", "/data-export", "/deck", "/divergence", "/explorer",
  "/wiki", "/github", "/mindmap", "/network", "/universe", "/roadmap", "/method", "/network/analytics",
];

/** Pages that change every day (live feeds, indexes); the rest are weekly. */
export const SITE_DAILY_PATHS: readonly string[] = ["/", "/signals", "/blog", "/overview", "/registry", "/calendar", "/index", "/cipx-index", "/research"];

/** Whether the sitemap index lists the GitHub activity pages (sitemap-activity.xml). Off here: these pages are a line or two each and are marked noindex. */
export const SITE_LIST_GITHUB_ACTIVITY: boolean = false;
