import { describe, expect, it } from "vitest";
import { ENGINES, accessFor, countLocs, engineAccess, parseRobots, sitemapChildren, sitemapKind } from "./geo-crawlers";

const ROBOTS = `
User-agent: Googlebot
Allow: /

# OpenAI
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: *
Allow: /
Disallow: /api/

Sitemap: https://canton.w3ai.io/sitemap.xml
`;

describe("robots access", () => {
  const robots = parseRobots(ROBOTS);

  it("reads groups, shared user-agent lines and the sitemap", () => {
    expect(robots.sitemaps).toEqual(["https://canton.w3ai.io/sitemap.xml"]);
    expect(robots.groups.find((g) => g.agents.includes("oai-searchbot"))?.agents).toEqual(["oai-searchbot", "chatgpt-user"]);
  });

  it("separates crawlers that are named, covered by the catch-all, and blocked", () => {
    expect(accessFor(robots, "OAI-SearchBot")).toBe("explicit");
    expect(accessFor(robots, "chatgpt-user")).toBe("explicit");
    expect(accessFor(robots, "PerplexityBot")).toBe("default");
    expect(accessFor(robots, "GPTBot")).toBe("blocked");
  });

  it("treats a catch-all Disallow as blocking every crawler it covers", () => {
    const closed = parseRobots("User-agent: *\nDisallow: /\n");
    expect(accessFor(closed, "PerplexityBot")).toBe("blocked");
    expect(engineAccess(closed).every((e) => e.status === "blocked")).toBe(true);
  });

  it("treats an empty file and an empty Disallow as open", () => {
    expect(accessFor(parseRobots(""), "GPTBot")).toBe("default");
    expect(accessFor(parseRobots("User-agent: *\nDisallow:\n"), "GPTBot")).toBe("default");
  });

  it("marks an engine partial when only some of its crawlers are blocked", () => {
    const chatgpt = engineAccess(robots).find((e) => e.engine.key === "chatgpt")!;
    expect(chatgpt.status).toBe("partial");
    expect(engineAccess(robots).find((e) => e.engine.key === "perplexity")!.status).toBe("open");
  });

  it("lists each crawler once across the catalogue", () => {
    const all = ENGINES.flatMap((e) => e.crawlers.map((c) => c.ua.toLowerCase()));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("sitemap reading", () => {
  it("turns index entries into host-relative paths and counts addresses", () => {
    const index = `<sitemapindex><sitemap><loc>https://canton.w3ai.io/sitemap-pages.xml</loc></sitemap><sitemap><loc>https://canton.w3ai.io/sitemap-signals.xml?page=2&amp;x=1</loc></sitemap></sitemapindex>`;
    expect(sitemapChildren(index)).toEqual(["/sitemap-pages.xml", "/sitemap-signals.xml?page=2&x=1"]);
    expect(sitemapChildren("<urlset><url><loc>https://canton.w3ai.io/</loc></url></urlset>")).toEqual([]);
    expect(countLocs("<urlset><url><loc>a</loc></url><url><loc>b</loc></url></urlset>")).toBe(2);
    expect(sitemapKind("/sitemap-feed.xml?page=2")).toBe("Stories");
    expect(sitemapKind("/sitemap-activity.xml?page=2")).toBe("Stories");
    expect(sitemapKind("/sitemap-registry.xml")).toBe("Registry");
  });
});
