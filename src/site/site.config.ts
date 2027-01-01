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
  "/", "/media", "/media/canton-intokenization-2min", "/media/canton-in-tokenization", "/media/deepdive", "/media/teaser", "/media/x", "/media/contemporary-canton", "/media/contemporary-money", "/media/contemporary-consensus", "/media/contemporary-satoshi", "/media/contemporary-exchange", "/media/contemporary-collectibles", "/media/contemporary-agents", "/media/contemporary-assets", "/media/contemporary-pivot", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/signals", "/blog", "/projects",
  "/overview", "/registry", "/whitepapers", "/calendar", "/backtest", "/social", "/rewards", "/index",
  "/developers", "/dev-fund", "/validators", "/api", "/adoption", "/analyst", "/coverage", "/data-export", "/deck", "/divergence", "/explorer",
  "/wiki", "/github", "/mindmap", "/network", "/universe", "/roadmap", "/method",
  "/agent-sdk", "/learn", "/alerts", "/oracle", "/governance", "/network-status",
];

/** Pages that change every day (live feeds, indexes); the rest are weekly. */
export const SITE_DAILY_PATHS: readonly string[] = ["/", "/signals", "/blog", "/overview", "/registry", "/calendar", "/index", "/cipx-index", "/research"];

/**
 * Whether automated GitHub-activity pages (commits, pull requests, releases) are listed in the
 * sitemap. When false, /sitemap.xml leaves the sitemap-activity files out, the reads that only
 * served them are skipped, and /sitemap-activity.xml answers with an empty <urlset>.
 * The pages themselves stay reachable and indexable; this only stops advertising them.
 */
export const SITE_ACTIVITY_IN_SITEMAP: boolean = false;
