import { describe, expect, it } from "vitest";
import { filterPosts, type PostFilters } from "./x-filters";
import type { XAccountData } from "./x-data";
const base: PostFilters = { account: "all", query: "", days: "all", start: "", end: "", kind: "all", sort: "recent" };
const accounts: XAccountData[] = [{ handle: "CantonSignals", fetchedAt: "2026-12-11T21:00:00Z", posts: [
  { id: "a", text: "Canton tokenization", createdAt: "2026-12-11T18:00:00Z", likes: 2, replies: 1, reposts: 0, quotes: 0, bookmarks: 0, impressions: 10, profileClicks: null, linkClicks: null },
  { id: "b", text: "A reply", createdAt: "2026-12-01T18:00:00Z", reply: true, likes: 5, replies: 0, reposts: 0, quotes: 0, bookmarks: 0, impressions: 20, profileClicks: null, linkClicks: null },
] }];
const run = (f: Partial<PostFilters>) => filterPosts(accounts, { ...base, ...f }, "2026-12-11T21:00:00Z");
describe("X post filters", () => {
  it("matches account and case-insensitive post search", () => { expect(run({ account: "CantonSignals", query: "TOKENIZATION" }).map((p) => p.id)).toEqual(["a"]); expect(run({ account: "other" })).toEqual([]); });
  it("filters seven days from the snapshot, not the visitor clock", () => { expect(run({ days: "7" }).map((p) => p.id)).toEqual(["a"]); });
  it("separates replies", () => { expect(run({ kind: "replies" }).map((p) => p.id)).toEqual(["b"]); });
  it("includes the entire custom end date", () => { expect(run({ days: "custom", start: "2026-12-01", end: "2026-12-01" }).map((p) => p.id)).toEqual(["b"]); });
  it("sorts by actual engagements", () => { expect(run({ sort: "engagement" }).map((p) => p.id)).toEqual(["b", "a"]); });
  it("rejects invalid custom ranges", () => { expect(run({ days: "custom", start: "2026-12-11", end: "2026-12-01" })).toEqual([]); });
});