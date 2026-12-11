import { describe, expect, it } from "vitest";
import { summarize, dailyCounts, totalAccountPosts, type XPost } from "./x-data";

const p = (d: string, impressions: number, likes: number, extra: Partial<XPost> = {}): XPost => ({
  id: d, text: "", createdAt: d, likes, reposts: 0, replies: 0, quotes: 0, bookmarks: 0, impressions,
  profileClicks: null, linkClicks: null, ...extra,
});

describe("x data", () => {
  const accounts = [
    { handle: "CantonSignals", fetchedAt: "2026-12-11T21:47:00Z", postCount: 1200, posts: [p("2026-12-11T01:00:00Z", 200, 3)] },
    { handle: "infinitimarkets", fetchedAt: "2026-12-11T21:47:00Z", postCount: 3400, posts: [] },
  ];
  it("uses X account totals instead of the recent-post sample", () => {
    expect(totalAccountPosts(accounts)).toBe(4600);
  });
  it("uses the selected account's total independently of its loaded posts", () => {
    expect(totalAccountPosts(accounts, "infinitimarkets")).toBe(3400);
  });
  it("does not report an incomplete combined total when X omits an account count", () => {
    expect(totalAccountPosts([...accounts, { handle: "infinitisignals", fetchedAt: "2026-12-11T21:47:00Z" }])).toBeNull();
  });
  it("preserves a genuine zero and rejects invalid or unavailable counts", () => {
    expect(totalAccountPosts([{ handle: "zero", fetchedAt: "", postCount: 0 }])).toBe(0);
    expect(totalAccountPosts([{ handle: "invalid", fetchedAt: "", postCount: -1 }])).toBeNull();
    expect(totalAccountPosts([{ handle: "failed", fetchedAt: "", postCount: 10, error: "Unavailable" }])).toBeNull();
    expect(totalAccountPosts(accounts, "missing")).toBeNull();
  });
  it("keeps post profile clicks from X", () => {
    expect(summarize([p("2026-12-07T01:00:00Z", 200, 3, { profileClicks: 7 })]).profileClicks).toBe(7);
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
