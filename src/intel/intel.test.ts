import { describe, expect, it } from "vitest";
import { CRYPTO_SOURCE, articlePublishedAt, canonicalUrl, deskOf, feedCandidates, isGithub, judgeCrypto, keepsItem, needsReview, parseFeed, verificationOf } from "./intel";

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

describe("Crypto Compass rules", () => {
  const source = { id: CRYPTO_SOURCE, priority: "P1", category: "infiniti" };
  const story = (title: string, summary = "", over = {}) => ({ url: "https://cryptocompass.com/articles/a", title, summary, published_at: new Date().toISOString(), ...over });
  const NEWS = ["Mt. Gox wallets transfer around $1.66B in Bitcoin to new, unidentified wallets", "Vietnam grants first crypto exchange license to SCEX under five-year pilot", "Coinbase Exploit: Did Hacker Test a 99% Script Before $80M Losses?", "Binance-owned GOPAX resumes limited service 52 days after hack threat", "UK clarifies when 0.5% transfer tax applies to tokenized funds"];
  const LOW = ["Aster Price Prediction: Can Buybacks Help ASTER Break $0.4106?", "How to Check Meme Coin Token Distribution Before Buying", "3 Promising Crypto Coins to Stack Now: DOGE, LUNA, BNB", "Crypto Summit 2027 Moscow: Ticket Prices and 10% Discount Offer", "Geoff Kendrick Puts a $250 Target on Solana for End of 2026, Down From $310", "Mt. Gox Moves Bitcoin: Asia Session Roundup", "Enter long BTC/USDT with 80% confidence", "Bitcoin Faces Bearish Pressure as Long-Term Moving Averages Put $42,000 Support in Focus", "XRP vs. XLM vs. HBAR: Institutional Adoption"];

  it("collects digital-asset news that never names Canton, and nothing of low value or about other things", () => {
    for (const t of NEWS) expect(keepsItem(source, story(t)), t).toBe(true);
    for (const t of [...LOW, "Disney World's $499 perk is now sold out into 2027", "Gold wipes out Christmas Eve gains as the dollar firms ahead of Fed minutes"]) expect(keepsItem(source, story(t)), t).toBe(false);
    expect(keepsItem(source, story(NEWS[0]!, "", { published_at: null }))).toBe(false);
    expect(keepsItem({ ...source, id: "coindesk" }, story(NEWS[0]!))).toBe(false); // every other source as before
    expect(keepsItem({ ...source, category: "canton-only" }, story(NEWS[0]!))).toBe(false);
  });

  it("refuses relisted and undated stories, thin pages and pages filed as guides", () => {
    const reason = (over = {}, body?: string) => judgeCrypto(story(NEWS[1]!, "", over), body).reason;
    expect(reason()).toBe("digital-asset news");
    expect(reason({ published_at: null })).toBe("undated");
    expect(reason({ url: "https://bitrss.com/a" })).toBe("relisted from another publisher");
    expect(reason({}, "Short text.")).toBe("too little source text");
    expect(reason({}, "A complete report. ".repeat(80))).toBe("digital-asset news");
    expect(reason({}, `Home / Articles / Guides \n Guides\n${"A complete report. ".repeat(80)}`)).toBe("guide, list, promotion or price talk");
  });

  it("knows the desk of an article from its source", () => {
    expect(deskOf("https://www.cryptocompass.com/articles/a")).toBe("crypto");
    expect(deskOf("https://coindesk.com/a")).toBeUndefined();
    expect(deskOf(undefined)).toBeUndefined();
  });
});
