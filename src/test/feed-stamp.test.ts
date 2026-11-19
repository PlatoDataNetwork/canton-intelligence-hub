import { describe, expect, it } from "vitest";
import { feedStamp, stripFeedPrefix, stripLeadFeedLine, withFeedPrefix } from "@/lib/feed-stamp";

const D = "2026-11-19T20:12:00+00:00"; // 3:12 PM New York on Nov 19, 2026

describe("feed attribution line", () => {
  it("stamps the feed line in Eastern time", () => {
    expect(feedStamp(D)).toBe("Nov 19, 2026 · 3:12 PM ET");
  });

  it("prefixes a plain summary once, and never doubles an existing prefix", () => {
    expect(withFeedPrefix("Predge seeks a champion.", D)).toBe("Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET) - Predge seeks a champion.");
    const already = "Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET) - Predge seeks a champion.";
    expect(withFeedPrefix(already, D)).toBe(already);
  });

  it("drops the attribution from a card summary", () => {
    expect(stripFeedPrefix("Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET) - Predge seeks a champion.")).toBe("Predge seeks a champion.");
    expect(stripFeedPrefix("Predge seeks a champion.")).toBe("Predge seeks a champion.");
  });

  it("drops an opening attribution line from article text, but keeps later mentions", () => {
    const md = "Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET)\n\nPredge seeks a champion.\n\nThe Canton Signal Feed reported the vote.";
    expect(stripLeadFeedLine(md)).toBe("Predge seeks a champion.\n\nThe Canton Signal Feed reported the vote.");
  });

  it("drops an inline opening attribution and keeps the sentence", () => {
    expect(stripLeadFeedLine("Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET) - Predge seeks a champion.\n\nMore text."))
      .toBe("Predge seeks a champion.\n\nMore text.");
  });

  it("leaves article text that does not open with the attribution untouched", () => {
    const md = "## Predge\n\nThe Canton Signal Feed (Nov 19, 2026 · 3:12 PM ET) says the vote opened.";
    expect(stripLeadFeedLine(md)).toBe(md);
  });
});
