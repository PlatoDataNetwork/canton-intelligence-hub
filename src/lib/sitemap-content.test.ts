import { describe, expect, it } from "vitest";
import { SITEMAP_PAGE_PATHS, feedSitemapChildPaths, feedSitemapPaths, sitemapIndexXml, urlSetXml, researchSitemapEntries } from "./sitemap-content";
import { RESEARCH_SITEMAP_ENTRIES } from "./sitemap-research";

describe("sitemap groups", () => {
  it("lists one numbered feed sitemap per 1,000 stories", () => {
    expect(feedSitemapChildPaths(0)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml"]);
    expect(feedSitemapChildPaths(1)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1"]);
    expect(feedSitemapChildPaths(1000)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1"]);
    expect(feedSitemapChildPaths(1001)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1", "/sitemap-feed.xml?page=2"]);
    expect(feedSitemapChildPaths(9441)).toHaveLength(12);
  });

  it("keeps the parent as an index of core pages and numbered feed groups", () => {
    const xml = sitemapIndexXml(feedSitemapChildPaths(1001));
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-pages.xml</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-feed.xml?page=1</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-feed.xml?page=2</loc>");
    expect(xml).not.toContain("<urlset");
    expect(xml).not.toContain("/signals/canton-");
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
