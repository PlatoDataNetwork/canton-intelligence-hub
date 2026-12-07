import { describe, expect, it } from "vitest";
import { summarize, dailyCounts, reportedProfileVisits, type XPost } from "./x-data";

const p = (d: string, impressions: number, likes: number, extra: Partial<XPost> = {}): XPost => ({
  id: d, text: "", createdAt: d, likes, reposts: 0, replies: 0, quotes: 0, bookmarks: 0, impressions,
  profileClicks: null, linkClicks: null, ...extra,
});

describe("x data", () => {
  it("keeps the reported 18,358 Infiniti Markets profile visits separate from post clicks", () => {
    expect(reportedProfileVisits("@infinitimarkets")).toMatchObject({ value: 18_358, reportedAt: "2026-12-07" });
    expect(summarize([p("2026-12-07T01:00:00Z", 200, 3, { profileClicks: 7 })]).profileClicks).toBe(7);
  });

  it("does not assign Infiniti Markets visits to Canton Signals", () => {
    expect(reportedProfileVisits("CantonSignals")).toBeNull();
  });

  it("uses the owner's confirmed 7-day Creator Studio period", () => {
    expect(reportedProfileVisits("infinitimarkets")?.periodDays).toBe(7);
  });

  it("engagement rate is engagements divided by impressions", () => {
    expect(summarize([p("2026-12-06T01:00:00Z", 200, 3), p("2026-12-06T02:00:00Z", 100, 0)]).rate).toBeCloseTo(0.01);
  });

  it("sums every Creator Studio post metric separately", () => {
    const s = summarize([p("2026-12-06T01:00:00Z", 200, 3, {
      reposts: 2, replies: 4, quotes: 1, bookmarks: 5, profileClicks: 7, linkClicks: 9,
    })]);
    expect(s).toMatchObject({ likes: 3, reposts: 2, replies: 4, quotes: 1, bookmarks: 5, engagements: 15, profileClicks: 7, linkClicks: 9 });
  });

  it("marks profile and link clicks unavailable instead of inventing zeroes", () => {
    const s = summarize([p("2026-12-06T01:00:00Z", 200, 3)]);
    expect(s.profileClicks).toBeNull();
    expect(s.linkClicks).toBeNull();
  });

  it("counts non-reply posts and replies per UTC day", () => {
    const d = dailyCounts([
      p("2026-12-06T01:00:00Z", 1, 1),
      p("2026-12-06T02:00:00Z", 1, 1, { reply: true }),
    ], 2, Date.parse("2026-12-06T12:00:00Z"));
    expect(d.map((x) => x.posts)).toEqual([0, 1]);
    expect(d.map((x) => x.replies)).toEqual([0, 1]);
  });
});
