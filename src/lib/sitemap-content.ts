import { feedSlug } from "@/lib/feed-slug";

export const SITEMAP_BASE_URL = "https://canton.w3ai.io";
export const SITEMAP_PAGE_SIZE = 1000;

// Public, indexable pages. Add new public pages here.
export const SITEMAP_PAGE_PATHS = [
  "/", "/video", "/video/canton-in-tokenization", "/video/deepdive", "/video/teaser", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/signals", "/blog", "/projects",
  "/overview", "/registry", "/showcase", "/whitepapers", "/calendar", "/backtest", "/search", "/social", "/rewards", "/index",
  "/developers", "/dev-fund", "/validators", "/api", "/adoption", "/analyst", "/coverage", "/data-export", "/deck", "/divergence", "/explorer",
  "/wiki", "/exports", "/github", "/graph", "/network", "/universe", "/roadmap", "/method", "/network/analytics",
] as const;

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const escapeXml = (value: string) => value.replace(
  /[&<>"']/g,
  (character) => XML_ENTITIES[character] ?? character,
);

const absoluteUrl = (path: string) => escapeXml(new URL(path, SITEMAP_BASE_URL).href);

export function feedSitemapChildPaths(storyCount: number): string[] {
  const feedGroups = Math.ceil(Math.max(0, storyCount) / SITEMAP_PAGE_SIZE);
  return [
    "/sitemap-pages.xml",
    "/sitemap-registry.xml",
    ...Array.from({ length: feedGroups }, (_, index) => `/sitemap-feed.xml?page=${index + 1}`),
  ];
}

export function sitemapIndexXml(paths: readonly string[]): string {
  const sitemaps = [...new Set(paths)].map((path) => `<sitemap><loc>${absoluteUrl(path)}</loc></sitemap>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps}</sitemapindex>`;
}

export type SitemapEntry = { path: string; lastmod?: string | null; changefreq?: string; priority?: number };

// lastmod is only written from a page-specific content timestamp; never from "now".
export function urlSetXml(entries: readonly (string | SitemapEntry)[], defaults: { changefreq?: string; priority?: number } = {}): string {
  const seen = new Set<string>();
  const urls = entries.map((e) => (typeof e === "string" ? { path: e } : e)).filter((e) => !seen.has(e.path) && seen.add(e.path)).map((e) => {
    const changefreq = e.changefreq ?? defaults.changefreq;
    const priority = e.priority ?? defaults.priority;
    const date = e.lastmod ? new Date(e.lastmod) : null;
    const lastmod = date && !Number.isNaN(date.getTime()) ? `<lastmod>${date.toISOString()}</lastmod>` : "";
    return `<url><loc>${absoluteUrl(e.path)}</loc>${lastmod}${changefreq ? `<changefreq>${changefreq}</changefreq>` : ""}${priority != null ? `<priority>${priority.toFixed(1)}</priority>` : ""}</url>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

/** Fixed pages: home highest, live feeds daily, reference pages weekly. */
export function pageSitemapEntries(paths: readonly string[]): SitemapEntry[] {
  const DAILY = new Set(["/", "/signals", "/blog", "/overview", "/registry", "/calendar", "/index", "/cipx-index", "/research"]);
  return paths.map((path) => ({ path, changefreq: DAILY.has(path) ? "daily" : "weekly", priority: path === "/" ? 1 : DAILY.has(path) ? 0.8 : 0.6 }));
}

/** Publication labels are not modification dates; omit lastmod for these reports. */
export function researchSitemapEntries(
  reports: readonly { id: string; file: string }[],
  bodies: Readonly<Record<string, string>>,
): SitemapEntry[] {
  const seen = new Set<string>();
  return reports.filter((report) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(report.id)) return false;
    if (report.file !== `research/${report.id}.article.html`) return false;
    if (!bodies[report.file]?.trim() || seen.has(report.id)) return false;
    seen.add(report.id);
    return true;
  }).map((report) => ({ path: `/research/${report.id}`, changefreq: "monthly", priority: 0.7 }));
}

export function feedSitemapEntries(rows: readonly { title: string; published_at: string | null }[]): SitemapEntry[] {
  return rows.filter((r) => r.title.trim()).map((r) => ({ path: `/signals/${feedSlug(r.title)}`, lastmod: r.published_at, changefreq: "monthly", priority: 0.5 }))
    .filter((e) => e.path !== "/signals/");
}

export function feedSitemapPaths(titles: readonly string[]): string[] {
  return [...new Set(titles.filter((title) => title.trim()).map((title) => feedSlug(title)).filter(Boolean))]
    .map((slug) => `/signals/${slug}`);
}
