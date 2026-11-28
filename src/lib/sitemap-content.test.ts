import { describe, expect, it } from "vitest";
import { SITEMAP_PAGE_PATHS, feedSitemapChildPaths, feedSitemapPaths, sitemapIndexXml, urlSetXml } from "./sitemap-content";

describe("sitemap groups", () => {
  it("lists one numbered feed sitemap per 1,000 stories", () => {
    expect(feedSitemapChildPaths(0)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml"]);
    expect(feedSitemapChildPaths(1)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1"]);
    expect(feedSitemapChildPaths(1000)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1"]);
    expect(feedSitemapChildPaths(1001)).toEqual(["/sitemap-pages.xml", "/sitemap-registry.xml", "/sitemap-feed.xml?page=1", "/sitemap-feed.xml?page=2"]);
    expect(feedSitemapChildPaths(9441)).toHaveLength(11);
  });

  it("keeps the parent as an index of core pages and numbered feed groups", () => {
    const xml = sitemapIndexXml(feedSitemapChildPaths(1001));
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-pages.xml</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-feed.xml?page=1</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-feed.xml?page=2</loc>");
    expect(xml).not.toContain("<urlset");
    expect(xml).not.toContain("/feed/canton-");
  });

  it("keeps core pages separate and removes duplicate paths", () => {
    const xml = urlSetXml([...SITEMAP_PAGE_PATHS, "/research"]);
    expect(xml).toContain("<loc>https://canton.w3ai.io/research</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/signal</loc>");
    expect(xml).not.toContain("/sitemap.xml</loc>");
    expect(xml.match(/<url>/g)).toHaveLength(SITEMAP_PAGE_PATHS.length);
  });

  it("deduplicates story slugs and ignores empty titles", () => {
    expect(feedSitemapPaths(["Canton & Web3: Update", "Canton & Web3: Update", "", "  "])).toEqual([
      "/feed/canton-and-web3-update",
    ]);
  });
});
