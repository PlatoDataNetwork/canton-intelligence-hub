import { describe, expect, it } from "vitest";
import { SITEMAP_PAGE_PATHS, feedSitemapPaths, sitemapIndexEntries, sitemapIndexXml, urlSetXml, researchSitemapEntries } from "./sitemap-content";
import { RESEARCH_SITEMAP_ENTRIES } from "./sitemap-research";

describe("sitemap groups", () => {
  it("indexes pages, registry, every signals file and every activity file, with each file's newest date", () => {
    const entries = sitemapIndexEntries(["2026-12-14T10:00:00Z", "2026-11-01T00:00:00Z"], ["2026-12-15T09:00:00Z"], []);
    expect(entries.map((e) => e.path)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-signals.xml?page=1", "/sitemap-signals.xml?page=2", "/sitemap-activity.xml?page=1"]);
    const xml = sitemapIndexXml(entries);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-signals.xml?page=2</loc><lastmod>2026-11-01T00:00:00.000Z</lastmod>");
    expect(xml).not.toContain("<urlset");
    expect(xml).not.toContain("sitemap-feed");
  });

  it("repeats every file per enabled language, English first", () => {
    const paths = sitemapIndexEntries(["2026-12-14T10:00:00Z"], [], ["ar"]).map((e) => e.path);
    expect(paths).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-signals.xml?page=1", "/sitemap-pages.xml?lang=ar", "/sitemap-registry.xml?lang=ar", "/sitemap-signals.xml?page=1&lang=ar"]);
  });

  it("leaves search results and redirecting aliases out of the page list", () => {
    expect(SITEMAP_PAGE_PATHS).not.toContain("/search");
    expect(SITEMAP_PAGE_PATHS).not.toContain("/exports");
  });

  it("writes English only, without hreflang, while no other language is enabled", () => {
    const xml = urlSetXml(["/signals"], {}, { locales: [] });
    expect(xml).not.toContain("xhtml:link");
    expect(xml).toContain("<loc>https://canton.w3ai.io/signals</loc>");
  });

  it("lists every language version of a page once a language is enabled", () => {
    const en = urlSetXml(["/signals", "/"], {}, { locales: ["ar", "zh"] });
    expect(en).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(en).toContain('<loc>https://canton.w3ai.io/signals</loc><xhtml:link rel="alternate" hreflang="en" href="https://canton.w3ai.io/signals"/><xhtml:link rel="alternate" hreflang="ar" href="https://canton.w3ai.io/ar/signals"/><xhtml:link rel="alternate" hreflang="zh-Hans" href="https://canton.w3ai.io/zh/signals"/><xhtml:link rel="alternate" hreflang="x-default" href="https://canton.w3ai.io/signals"/>');
    const ar = urlSetXml(["/signals", "/"], {}, { lang: "ar", locales: ["ar"] });
    expect(ar).toContain("<loc>https://canton.w3ai.io/ar/signals</loc>");
    expect(ar).toContain("<loc>https://canton.w3ai.io/ar</loc>");
  });

  it("keeps core pages separate and removes duplicate paths", () => {
    const xml = urlSetXml([...SITEMAP_PAGE_PATHS, "/research"]);
    expect(xml).toContain("<loc>https://canton.w3ai.io/research</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/signals</loc>");
    expect(xml).not.toContain("<loc>https://canton.w3ai.io/signal</loc>");
    expect(xml).not.toContain("/sitemap.xml</loc>");
    expect(xml.match(/<url>/g)).toHaveLength(SITEMAP_PAGE_PATHS.length);
  });

  it("deduplicates story slugs and ignores empty titles", () => {
    expect(feedSitemapPaths(["Canton & Web3: Update", "Canton & Web3: Update", "", "  "])).toEqual([
      "/signals/canton-and-web3-update",
    ]);
  });
});

import { urlSetXml as urlSet2, feedSitemapEntries } from "./sitemap-content";
describe("sitemap url tags", () => {
  it("writes lastmod from the signal's publish date plus changefreq and priority", () => {
    const xml = urlSet2(feedSitemapEntries([{ title: "Hello World", published_at: "2026-11-20T15:00:00Z" }]));
    expect(xml).toContain("<lastmod>2026-11-20T15:00:00.000Z</lastmod><changefreq>monthly</changefreq><priority>0.5</priority>");
  });
  it("omits lastmod when there is no page-specific date", () => {
    const xml = urlSet2(["/registry"], { changefreq: "weekly", priority: 0.7 });
    expect(xml).not.toContain("<lastmod>");
    expect(xml).toContain("<changefreq>weekly</changefreq><priority>0.7</priority>");
  });
});

describe("completed research sitemap", () => {
  it("includes the completed flagship report on canton.w3ai.io", () => {
    expect(urlSetXml(RESEARCH_SITEMAP_ENTRIES)).toContain("<loc>https://canton.w3ai.io/research/canton-ecosystem-intokenization</loc>");
  });
  it("includes all five published research collections without duplicate reports", () => {
    const paths = RESEARCH_SITEMAP_ENTRIES.map((entry) => entry.path);
    expect(paths).toContain("/research/canton-vs-chainlink-dvp");
    expect(paths).toContain("/research/dtcc-tokenization-institutional-adoption");
    expect(paths).toContain("/research/rwa-canton-next-100-trillion");
    expect(paths).toContain("/research/validators-canton-node-network-overview");
    expect(paths).toContain("/research/hypernative-deep-dive");
    expect(new Set(paths).size).toBe(paths.length);
  });
  it("excludes reports without a nonempty matching published body", () => {
    const entries = researchSitemapEntries([
      { id: "complete", file: "research/complete.article.html" },
      { id: "missing", file: "research/missing.article.html" },
      { id: "empty", file: "research/empty.article.html" },
      { id: "mismatch", file: "research/complete.article.html" },
      { id: "complete", file: "research/complete.article.html" },
    ], { "research/complete.article.html": "<article>Published report</article>", "research/empty.article.html": "  " });
    expect(entries.map((entry) => entry.path)).toEqual(["/research/complete"]);
  });
  it("omits research lastmod rather than using publication, build or current dates", () => {
    expect(RESEARCH_SITEMAP_ENTRIES.length).toBeGreaterThan(0);
    expect(urlSetXml(RESEARCH_SITEMAP_ENTRIES)).not.toContain("<lastmod>");
  });
});
