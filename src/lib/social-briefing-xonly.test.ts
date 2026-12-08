import { describe, expect, it } from "vitest";
import { briefingRows, postsSignals, usedUrls } from "./social-briefing";

describe("X posting rules", () => {
  it("X accounts get only the briefing thread, no single Canton Signals posts", () => {
    expect(postsSignals("x")).toBe(false);
    expect(postsSignals("x_canton")).toBe(false);
    expect(postsSignals("x_infiniti")).toBe(false);
    expect(postsSignals("telegram")).toBe(true);
  });
  it("a story already posted as a single post is never reused in a briefing", () => {
    const now = new Date("2026-12-08T13:00:00Z");
    const rows = [1, 2, 3].map((i) => ({ url: `https://s.example/${i}`, title: `Story ${i}`, description: "", source_type: "web", published_at: new Date(now.getTime() - i * 60_000).toISOString() }));
    const used = usedUrls([{ kind: "signal", dedupe_key: "https://s.example/1", item_urls: null }, { kind: "briefing", dedupe_key: "2026-12-08T12:30", item_urls: ["https://s.example/2"] }]);
    expect(briefingRows(rows, now, used).map((r) => r.url)).toEqual(["https://s.example/3"]);
  });
});

import { formatBriefingPost, X_BRIEFING_HEADLINES } from "./social-briefing";
import { xLength, xPostParts } from "./social-x";
describe("X briefing format", () => {
  it("posts two stories, each with headline, summary and link, within 280 characters", () => {
    const now = new Date("2026-12-08T14:00:00Z");
    const rows = [1, 2, 3, 4].map((i) => ({ url: `https://s.example/${i}`, title: `Bank ${i} launches tokenized deposits on Canton Network`, description: `Bank ${i} said the pilot settles deposits on-chain for institutional clients. More detail follows here.`, source_type: "web", published_at: new Date(now.getTime() - i * 60_000).toISOString() }));
    const pick = briefingRows(rows, now, new Set(), X_BRIEFING_HEADLINES);
    expect(pick).toHaveLength(2);
    const parts = xPostParts(formatBriefingPost(pick, now, "x"));
    expect(parts).toHaveLength(2);
    for (const p of parts) { expect(p).toMatch(/settles deposits on-chain/); expect(p).toMatch(/https:\/\/canton\.w3ai\.io\/feed\//); expect(xLength(p)).toBeLessThanOrEqual(280); }
  });
});

describe("X briefings never cut text", () => {
  it("drops a summary that does not fit whole instead of truncating it", () => {
    const now = new Date("2026-12-08T14:00:00Z");
    const long = "Word ".repeat(60).trim() + ".";
    const rows = [{ url: "https://s.example/1", title: "Bank launches tokenized deposits", description: long, source_type: "web", published_at: now.toISOString() }];
    const parts = xPostParts(formatBriefingPost(rows, now, "x"));
    expect(parts).toHaveLength(1);
    expect(parts[0]).not.toMatch(/…/);
    expect(parts[0]).not.toMatch(/Word Word/);
  });
});
