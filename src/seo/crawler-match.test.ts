import { describe, expect, it } from "vitest";
import { engineOf, matchCrawler, visitPath } from "./crawler-match";

describe("crawler matching", () => {
  it("names catalogued crawlers from real-shaped user agents", () => {
    expect(matchCrawler("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)")).toBe("GPTBot");
    expect(matchCrawler("Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)")).toBe("OAI-SearchBot");
    expect(matchCrawler("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)")).toBe("PerplexityBot");
    expect(matchCrawler("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")).toBe("Bingbot");
    expect(matchCrawler("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")).toBe("ClaudeBot");
  });

  it("prefers the longer name when one contains another", () => {
    expect(matchCrawler("Applebot-Extended/0.1")).toBe("Applebot-Extended");
    expect(matchCrawler("Mozilla/5.0 (Applebot/0.1; +http://www.apple.com/go/applebot)")).toBe("Applebot");
  });

  it("ignores browsers, empty headers and uncatalogued bots", () => {
    expect(matchCrawler("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15")).toBeNull();
    expect(matchCrawler("AhrefsBot/7.0")).toBeNull();
    expect(matchCrawler(null)).toBeNull();
    expect(matchCrawler("")).toBeNull();
  });

  it("maps a crawler back to its engine", () => {
    expect(engineOf("GPTBot")).toBe("ChatGPT");
    expect(engineOf("Bingbot")).toBe("Bing & Copilot");
    expect(engineOf("nope")).toBe("Other");
  });
});

describe("which visits are recorded", () => {
  it("keeps page and feed reads without the query string", () => {
    expect(visitPath("GET", "https://example.org/signals-v2/a-story?utm=1")).toBe("/signals-v2/a-story");
    expect(visitPath("GET", "https://example.org/")).toBe("/");
    expect(visitPath("GET", "https://example.org/sitemap-feed.xml?page=2")).toBe("/sitemap-feed.xml");
  });

  it("drops writes, API calls, assets and local hosts", () => {
    expect(visitPath("POST", "https://example.org/")).toBeNull();
    expect(visitPath("GET", "https://example.org/api/public/health")).toBeNull();
    expect(visitPath("GET", "https://example.org/assets/app.js")).toBeNull();
    expect(visitPath("GET", "https://example.org/og-image.png")).toBeNull();
    expect(visitPath("GET", "http://localhost:8080/")).toBeNull();
    expect(visitPath("GET", "not a url")).toBeNull();
  });

  it("caps very long paths", () => {
    expect(visitPath("GET", `https://example.org/${"a".repeat(500)}`)?.length).toBe(300);
  });
});
