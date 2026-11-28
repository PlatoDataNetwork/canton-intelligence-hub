import { describe, expect, it } from "vitest";
import { SITEMAP_PAGE_PATHS, feedSitemapPaths, sitemapIndexXml, urlSetXml } from "./sitemap-content";

describe("sitemap groups", () => {
  it("keeps the parent as a lightweight index of both child sitemaps", () => {
    const xml = sitemapIndexXml();
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-pages.xml</loc>");
    expect(xml).toContain("<loc>https://canton.w3ai.io/sitemap-feed.xml</loc>");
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
