import { feedSlug } from "@/lib/feed-slug";

export const SITEMAP_BASE_URL = "https://canton.w3ai.io";
export const SITEMAP_CHILD_PATHS = ["/sitemap-pages.xml", "/sitemap-feed.xml"] as const;

// Public, indexable pages. Add new public pages here.
export const SITEMAP_PAGE_PATHS = [
  "/", "/video", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/api-docs", "/signal", "/blog",
  "/overview", "/registry", "/showcase", "/whitepapers", "/calendar", "/backtest", "/search", "/social", "/rewards", "/index",
  "/developers", "/validators", "/api",
] as const;

const escapeXml = (value: string) => value.replace(
  /[&<>"']/g,
  (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]!,
);

const absoluteUrl = (path: string) => escapeXml(new URL(path, SITEMAP_BASE_URL).href);

export function sitemapIndexXml(paths: readonly string[] = SITEMAP_CHILD_PATHS): string {
  const sitemaps = [...new Set(paths)].map((path) => `<sitemap><loc>${absoluteUrl(path)}</loc></sitemap>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps}</sitemapindex>`;
}

export function urlSetXml(paths: readonly string[]): string {
  const urls = [...new Set(paths)].map((path) => `<url><loc>${absoluteUrl(path)}</loc></url>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

export function feedSitemapPaths(titles: readonly string[]): string[] {
  return [...new Set(titles.filter((title) => title.trim()).map((title) => feedSlug(title)).filter(Boolean))]
    .map((slug) => `/feed/${slug}`);
}
