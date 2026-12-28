import { describe, expect, it } from "vitest";
import { articlePublishedAt, canonicalUrl, feedCandidates, isGithub, keepsItem, needsReview, parseFeed, verificationOf } from "./intel";

describe("Signals V2 rules", () => {
  it("never collects GitHub", () => {
    expect(isGithub("https://github.com/digital-asset/daml/releases")).toBe(true);
    expect(isGithub("https://www.canton.network/blog")).toBe(false);
  });
  it("parses RSS with original link and date", () => {
    const r = parseFeed(`<rss><channel><item><title>Bank joins Canton</title><link>https://x.com/a?utm_source=y</link><pubDate>Mon, 23 Nov 2026 10:00:00 GMT</pubDate></item></channel></rss>`, "https://x.com");
    expect(r.kind).toBe("rss");
    expect(r.items[0]?.url).toBe("https://x.com/a?utm_source=y");
    expect(r.items[0]?.published_at).toBe("2026-11-23T10:00:00.000Z");
  });
  it("rejects an HTML page as a feed", () => expect(parseFeed("<html><body>hi</body></html>", "https://x.com").items).toEqual([]));
  it("strips tracking from canonical URLs", () => expect(canonicalUrl("https://www.x.com/a/?utm_source=t#h")).toBe("https://x.com/a"));
  it("finds advertised feeds", () => expect(feedCandidates(`<link rel="alternate" type="application/rss+xml" href="/news.xml">`, "https://x.com")[0]).toBe("https://x.com/news.xml"));
  it("labels verification honestly", () => {
    expect(verificationOf("P0", "Anything", [], "a")).toBe("Official source");
    expect(verificationOf("P1", "Goldman Sachs tokenized bond settles Canton", [{ title: "Goldman Sachs tokenized bond pilot", source_id: "b" }], "a")).toBe("Corroborated");
    expect(verificationOf("P1", "Goldman Sachs tokenized bond", [{ title: "Goldman Sachs tokenized bond", source_id: "a" }], "a")).toBe("Single source");
  });
  it("publishes every relevant article without approval", () => {
    expect(needsReview("High", "Single source")).toBe(false);
  });
  it("uses the original date only for Hypernative rewrites", () => {
    expect(articlePublishedAt("hypernative", "2024-04-04T12:00:00.000Z", "2026-11-26T10:33:01.000Z")).toBe("2024-04-04T12:00:00.000Z");
    expect(articlePublishedAt("canton-network", "2024-04-04T12:00:00.000Z", "2026-11-26T10:33:01.000Z")).toBe("2026-11-26T10:33:01.000Z");
    expect(articlePublishedAt("hypernative", null, "2026-11-26T10:33:01.000Z")).toBeNull();
  });
});

import { parseSitemap } from "./intel";
describe("parseSitemap", () => {
  it("keeps only direct posts under the prefix in the URL fragment", () => {
    const xml = `<urlset><url><loc>https://x.io/insights/blog/a-post</loc><lastmod>2026-06-24T07:59:43Z</lastmod></url><url><loc>https://x.io/insights/blog</loc></url><url><loc>https://x.io/about</loc></url></urlset>`;
    const out = parseSitemap(xml, "https://x.io/sitemap.xml#/insights/blog/");
    expect(out.map((i) => i.url)).toEqual(["https://x.io/insights/blog/a-post"]);
    expect(out[0]!.title).toBe("A post");
  });
});

describe("collection source rules", () => {
  const story = (title: string, summary = "") => ({ title, summary });

  it("keeps only network stories for canton-only sources, even for P0 and full coverage", () => {
    const source = { id: "canton-only", priority: "P0", category: "canton-only" };
    expect(keepsItem(source, story("Canton: Native USDC goes live - 18 Dec 2026"))).toBe(true);
    expect(keepsItem(source, story("Institutional settlement update", "Canton Network"))).toBe(true);
    for (const title of [
      "Stablecoin settlement grows on Ethereum",
      "Tokenized treasuries hit a record",
      "Canton of Zurich adopts blockchain",
      "Canton, Ohio opens a blockchain lab",
    ]) {
      expect(keepsItem(source, story(title)), title).toBe(false);
      expect(keepsItem({ ...source, id: "hypernative" }, story(title)), title).toBe(false);
    }
  });

  it("keeps publication, P0 and Hypernative collection behavior unchanged", () => {
    expect(keepsItem({ id: "coindesk", priority: "P2", category: "publication" }, story("Stablecoin settlement grows on Ethereum"))).toBe(true);
    expect(keepsItem({ id: "canton-network", priority: "P0", category: "official" }, story("A general market update"))).toBe(true);
    expect(keepsItem({ id: "hypernative", priority: "P2", category: "publication" }, story("A general security update"))).toBe(true);
  });
});
