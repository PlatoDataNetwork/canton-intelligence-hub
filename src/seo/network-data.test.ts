import { describe, expect, it } from "vitest";
import {
  activityIsFlat, activityTiers, firstWindowWithData, freshnessOf, hostOf, inWindow,
  newestAt, operators, topHosts, windowLabel, type FeedItem, type Validator,
} from "./network-data";

const NOW = Date.parse("2026-12-27T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const item = (over: Partial<FeedItem> = {}): FeedItem => ({ source_type: "rss", host: "a.test", published_at: hoursAgo(1), ...over });

describe("newestAt", () => {
  it("finds the newest dated item whatever the order", () => {
    expect(newestAt([item({ published_at: hoursAgo(50) }), item({ published_at: hoursAgo(2) })])).toBe(NOW - 2 * 3600_000);
  });
  it("ignores undated and unparsable items, and reports nothing for an empty feed", () => {
    expect(newestAt([item({ published_at: undefined }), item({ published_at: "not a date" })])).toBeNull();
    expect(newestAt([])).toBeNull();
  });
});

describe("freshnessOf", () => {
  it("separates live, quiet and a paused pipeline", () => {
    expect(freshnessOf(NOW - 2 * 3600_000, NOW)).toBe("live");
    expect(freshnessOf(NOW - 20 * 3600_000, NOW)).toBe("quiet");
    expect(freshnessOf(NOW - 200 * 3600_000, NOW)).toBe("paused");
    expect(freshnessOf(null, NOW)).toBe("unknown");
  });
});

describe("inWindow", () => {
  const items = [item({ published_at: hoursAgo(1) }), item({ published_at: hoursAgo(100) }), item({ source_type: "github", published_at: hoursAgo(2) })];
  it("keeps only items inside the window", () => {
    expect(inWindow(items, 24, new Set(), NOW)).toHaveLength(2);
    expect(inWindow(items, 168, new Set(), NOW)).toHaveLength(3);
  });
  it("treats the All window as every dated item", () => {
    expect(inWindow(items, 0, new Set(), NOW)).toHaveLength(3);
  });
  it("respects the muted source types", () => {
    expect(inWindow(items, 0, new Set(["github"]), NOW)).toHaveLength(2);
  });
  it("drops an undated item rather than counting it as now", () => {
    expect(inWindow([item({ published_at: undefined })], 0, new Set(), NOW)).toHaveLength(0);
  });
});

describe("firstWindowWithData", () => {
  it("offers the narrowest window that still has something", () => {
    expect(firstWindowWithData([item({ published_at: hoursAgo(100) })], new Set(), NOW)).toBe(168);
    expect(firstWindowWithData([item({ published_at: hoursAgo(2) })], new Set(), NOW)).toBe(24);
  });
  it("offers nothing when the feed is empty", () => {
    expect(firstWindowWithData([], new Set(), NOW)).toBeNull();
  });
  it("names every window", () => {
    expect(windowLabel(0)).toBe("All");
    expect(windowLabel(168)).toBe("7d");
  });
});

describe("hostOf / topHosts", () => {
  it("groups GitHub by owner and strips www elsewhere", () => {
    expect(hostOf({ source_type: "github", url: "https://github.com/digital-asset/daml" })).toBe("gh/digital-asset");
    expect(hostOf({ source_type: "rss", host: "www.canton.network" })).toBe("canton.network");
    expect(hostOf({ source_type: "rss" })).toBe("unknown");
  });
  it("ranks hosts by volume", () => {
    const items = [item({ host: "a.test" }), item({ host: "a.test" }), item({ host: "b.test" })];
    expect(topHosts(items)).toEqual([{ host: "a.test", n: 2, type: "rss" }, { host: "b.test", n: 1, type: "rss" }]);
  });
});

const v = (name: string, activity: number, id = name): Validator => [id, name, 0, activity, 0, "", "", ""];

describe("operators", () => {
  it("merges an operator's nodes into one row instead of repeating the name", () => {
    const list = operators([v("Foundation", 100, "a"), v("Foundation", 100, "b"), v("Solo", 50)]);
    expect(list).toEqual([{ name: "Foundation", nodes: 2, activity: 100 }, { name: "Solo", nodes: 1, activity: 50 }]);
  });
  it("ranks by fleet size, because activity ties across almost every operator", () => {
    const list = operators([v("Big", 10, "a"), v("Big", 10, "b"), v("Big", 10, "c"), v("Loud", 99, "d")]);
    expect(list.map((o) => o.name)).toEqual(["Big", "Loud"]);
  });
  it("falls back to the id prefix when an operator has no name", () => {
    expect(operators([["abc::123", "", 0, 7, 0, "", "", ""]])[0]!.name).toBe("abc");
  });
});

describe("activityIsFlat / activityTiers", () => {
  it("detects the case where every top operator reports the same figure", () => {
    expect(activityIsFlat([{ name: "a", nodes: 1, activity: 5 }, { name: "b", nodes: 1, activity: 5 }])).toBe(true);
    expect(activityIsFlat([{ name: "a", nodes: 1, activity: 5 }, { name: "b", nodes: 1, activity: 4 }])).toBe(false);
    expect(activityIsFlat([{ name: "a", nodes: 1, activity: 5 }])).toBe(false);
  });
  it("shows how the whole set is distributed across activity figures", () => {
    const tiers = activityTiers([v("a", 10, "1"), v("b", 10, "2"), v("c", 10, "3"), v("d", 0, "4")]);
    expect(tiers[0]).toEqual({ activity: 10, validators: 3, share: 0.75 });
    expect(tiers[1]).toEqual({ activity: 0, validators: 1, share: 0.25 });
  });
});
