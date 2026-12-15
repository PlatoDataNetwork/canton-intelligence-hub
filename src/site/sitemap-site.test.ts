import { describe, expect, it } from "vitest";
import { urlSetXml } from "@/lib/sitemap-content";
import { RESEARCH_SITEMAP_ENTRIES } from "@/lib/sitemap-research";
import { SITE_EXTRA_PAGE_ENTRIES, SITE_REGISTRY_PATHS } from "./sitemap-site";

/* PER-SITE FILE: tests for this site's own sitemap content. */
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
  it("omits research lastmod rather than using publication, build or current dates", () => {
    expect(RESEARCH_SITEMAP_ENTRIES.length).toBeGreaterThan(0);
    expect(urlSetXml(RESEARCH_SITEMAP_ENTRIES)).not.toContain("<lastmod>");
  });
});

describe("site sitemap content", () => {
  it("lists every registry project and the research reports", () => {
    expect(SITE_REGISTRY_PATHS.length).toBeGreaterThan(0);
    expect(SITE_EXTRA_PAGE_ENTRIES.length).toBeGreaterThanOrEqual(RESEARCH_SITEMAP_ENTRIES.length);
  });
});
