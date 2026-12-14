import { feedSlug } from "@/lib/feed-slug";
import { alternatesOf, localizedPath, siteLocales } from "@/lib/site-locales";

export const SITEMAP_BASE_URL = "https://canton.w3ai.io";
/** Editorial signals per sitemap file. */
export const SIGNALS_PAGE_SIZE = 1000;
/** GitHub activity per sitemap file (each <url> is small; well under the 50,000-URL / 50 MB limit). */
export const ACTIVITY_PAGE_SIZE = 5000;
/** @deprecated old name, kept for callers of the 1,000-row page size. */
export const SITEMAP_PAGE_SIZE = SIGNALS_PAGE_SIZE;

// Public, indexable pages that answer 200 without a redirect. Add new public pages here.
// Search results (/search) and redirecting aliases (/exports → /data-export) stay out.
export const SITEMAP_PAGE_PATHS = [
  "/", "/video", "/video/canton-in-tokenization", "/video/deepdive", "/video/teaser", "/deepdive", "/about", "/cipx-index", "/research", "/community", "/disclaimer", "/signals", "/blog", "/projects",
  "/overview", "/registry", "/showcase", "/whitepapers", "/calendar", "/backtest", "/social", "/rewards", "/index",
  "/developers", "/dev-fund", "/validators", "/api", "/adoption", "/analyst", "/coverage", "/data-export", "/deck", "/divergence", "/explorer",
  "/wiki", "/github", "/graph", "/network", "/universe", "/roadmap", "/method", "/network/analytics",
] as const;

const XML_ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const escapeXml = (value: string) => value.replace(/[&<>"']/g, (character) => XML_ENTITIES[character] ?? character);
const absoluteUrl = (path: string) => escapeXml(new URL(path, SITEMAP_BASE_URL).href);
const isoDate = (value: string | null | undefined) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

export const XML_HEADERS = {
  "Content-Type": "application/xml; charset=utf-8",
  "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
  "X-Robots-Tag": "noindex",
} as const;

/** A sitemap file address, with ?lang= for a non-default language. */
export function sitemapFile(name: string, opts: { page?: number; lang?: string } = {}): string {
  const q = new URLSearchParams();
  if (opts.page) q.set("page", String(opts.page));
  if (opts.lang) q.set("lang", opts.lang);
  const s = q.toString();
  return `/${name}.xml${s ? `?${s}` : ""}`;
}

/** Read ?lang= from a sitemap request: an enabled locale, the default (""), or null when unknown. */
export function sitemapLang(url: URL, locales: readonly string[] = siteLocales()): string | null {
  const lang = url.searchParams.get("lang");
  if (!lang) return "";
  return locales.includes(lang) ? lang : null;
}

export type IndexEntry = { path: string; lastmod?: string | null };

/**
 * The sitemap index: pages, registry, editorial signals and GitHub activity, each file once
 * per language (English first). `signalDates` / `activityDates` hold each file's newest date.
 */
export function sitemapIndexEntries(signalDates: readonly (string | null)[], activityDates: readonly (string | null)[], locales: readonly string[] = siteLocales()): IndexEntry[] {
  const out: IndexEntry[] = [];
  for (const lang of ["", ...locales]) {
    out.push({ path: sitemapFile("sitemap-pages", { lang }) }, { path: sitemapFile("sitemap-registry", { lang }) });
    signalDates.forEach((lastmod, i) => out.push({ path: sitemapFile("sitemap-signals", { page: i + 1, lang }), lastmod }));
    activityDates.forEach((lastmod, i) => out.push({ path: sitemapFile("sitemap-activity", { page: i + 1, lang }), lastmod }));
  }
  return out;
}

export function sitemapIndexXml(entries: readonly (string | IndexEntry)[]): string {
  const seen = new Set<string>();
  const sitemaps = entries.map((e) => (typeof e === "string" ? { path: e } : e)).filter((e) => !seen.has(e.path) && seen.add(e.path)).map((e) => {
    const lastmod = isoDate(e.lastmod);
    return `<sitemap><loc>${absoluteUrl(e.path)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</sitemap>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemaps}</sitemapindex>`;
}

export type SitemapEntry = { path: string; lastmod?: string | null; changefreq?: string; priority?: number };

/**
 * A <urlset>. `lang` writes each page's address in that language; when any language besides
 * English is enabled, every <url> also lists all its language versions (hreflang + x-default).
 * lastmod is only written from a page-specific content timestamp; never from "now".
 */
export function urlSetXml(
  entries: readonly (string | SitemapEntry)[],
  defaults: { changefreq?: string; priority?: number } = {},
  opts: { lang?: string; locales?: readonly string[] } = {},
): string {
  const locales = opts.locales ?? siteLocales();
  const seen = new Set<string>();
  const urls = entries.map((e) => (typeof e === "string" ? { path: e } : e)).filter((e) => e.path && !seen.has(e.path) && seen.add(e.path)).map((e) => {
    const changefreq = e.changefreq ?? defaults.changefreq;
    const priority = e.priority ?? defaults.priority;
    const lastmod = isoDate(e.lastmod);
    const links = alternatesOf(e.path, locales).map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${absoluteUrl(a.path)}"/>`).join("");
    return `<url><loc>${absoluteUrl(localizedPath(e.path, opts.lang || undefined))}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}${changefreq ? `<changefreq>${changefreq}</changefreq>` : ""}${priority != null ? `<priority>${priority.toFixed(1)}</priority>` : ""}${links}</url>`;
  }).join("");
  const ns = locales.length ? ` xmlns:xhtml="http://www.w3.org/1999/xhtml"` : "";
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${ns}>${urls}</urlset>`;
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

/** Signal pages from feed rows: editorial stories rank above GitHub activity. */
export function feedSitemapEntries(rows: readonly { title: string; published_at: string | null }[], priority = 0.5): SitemapEntry[] {
  return rows.filter((r) => r.title.trim()).map((r) => ({ path: `/signals/${feedSlug(r.title)}`, lastmod: r.published_at, changefreq: "monthly", priority }))
    .filter((e) => e.path !== "/signals/");
}

export function feedSitemapPaths(titles: readonly string[]): string[] {
  return [...new Set(titles.filter((title) => title.trim()).map((title) => feedSlug(title)).filter(Boolean))]
    .map((slug) => `/signals/${slug}`);
}
