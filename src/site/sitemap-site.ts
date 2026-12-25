/**
 * PER-SITE FILE: the site's own extra sitemap content, read by the shared sitemap routes.
 * - SITE_REGISTRY_PATHS: one address per registry project (sitemap-registry.xml).
 * - SITE_EXTRA_PAGE_ENTRIES: pages beyond SITE_PAGE_PATHS (research reports, asset pages…)
 *   added to sitemap-pages.xml. Return [] when a site has none.
 */
import registry from "../../public/canton/data/registry.json";
import { BRIEFING_BASE, COMPANIES, briefingPath } from "@/briefings/build";
import type { SitemapEntry } from "@/lib/sitemap-content";
import { PRICED_ASSETS } from "@/research/cip-basket";
import { RESEARCH_SITEMAP_ENTRIES } from "@/lib/sitemap-research";

export const SITE_REGISTRY_PATHS: readonly string[] = (registry as { projects: { id: string }[] }).projects
  .map((p) => `/registry/${encodeURIComponent(p.id)}`);

// Constituent price pages are linked from the CIPX tape and Constituents tab.
export const SITE_EXTRA_PAGE_ENTRIES: readonly SitemapEntry[] = [
  ...RESEARCH_SITEMAP_ENTRIES,
  ...[BRIEFING_BASE, ...COMPANIES.map((c) => briefingPath(c.slug))].map((path) => ({ path, changefreq: "weekly", priority: 0.6 })),
  ...PRICED_ASSETS.map((a) => ({ path: `/asset/${encodeURIComponent(a.id)}`, changefreq: "daily", priority: 0.5 })),
];
