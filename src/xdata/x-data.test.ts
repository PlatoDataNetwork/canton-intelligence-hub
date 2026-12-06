import { describe, expect, it } from "vitest";
import { summarize, dailyCounts } from "./x-data";
const p = (d: string, impressions: number, likes: number) => ({ id: d, text: "", createdAt: d, likes, reposts: 0, replies: 0, quotes: 0, bookmarks: 0, impressions });
describe("x data", () => {
  it("engagement rate is engagements divided by impressions", () => {
    expect(summarize([p("2026-12-06T01:00:00Z", 200, 3), p("2026-12-06T02:00:00Z", 100, 0)]).rate).toBeCloseTo(0.01);
  });
  it("counts posts per UTC day", () => {
    const d = dailyCounts([p("2026-12-06T01:00:00Z", 1, 1)], 2, Date.parse("2026-12-06T12:00:00Z"));
    expect(d.map((x) => x.posts)).toEqual([0, 1]);
  });
});
