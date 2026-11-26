import { describe, expect, it } from "vitest";
import { formatSocialBriefing } from "./social-briefing";

const input = {
  timestamp: "2026-11-26T07:42:00Z",
  headline: "A published feed headline",
  copy: "A factual summary.",
  articleUrl: "https://canton.w3ai.io/feed/example",
  sourceName: "Original publisher",
  sourceUrl: "https://example.com/original",
};

describe("social briefing timestamps", () => {
  it("converts the actual UTC timestamp to Eastern date and AM/PM time", () => {
    expect(formatSocialBriefing(input)).toContain("Nov 26, 2026 · 2:42 AM EST");
  });
  it("refuses an invalid timestamp rather than producing a misleading dateline", () => {
    expect(() => formatSocialBriefing({ ...input, timestamp: "not-a-date" })).toThrow();
  });
});