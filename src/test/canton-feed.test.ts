import { describe, expect, it } from "vitest";

import {
  isCantonNetworkStory,
  matchingFeedProjects,
  mergeFeedItems,
  selectFeedProjects,
  type FeedItem,
  type FeedProject,
} from "@/research/feed.server";

const projects: FeedProject[] = [
  { id: "fireblocks", name: "Fireblocks", website: "https://www.fireblocks.com/" },
  { id: "tradeweb", name: "Tradeweb", website: "https://www.tradeweb.com/" },
];

const source = (overrides: Partial<FeedItem> = {}): FeedItem => ({
  kind: "web",
  url: "https://example.com/story",
  title: "A story",
  description: "",
  host: "example.com",
  favicon: "",
  age: "2026-11-10",
  projectIds: [],
  ...overrides,
});

describe("Canton Signal Feed relevance", () => {
  it("matches a registry company named in a Canton Network story", () => {
    const story = source({ title: "Fireblocks expands Canton Network settlement support" });
    expect(matchingFeedProjects(story, projects)).toEqual(["fireblocks"]);
  });

  it("matches a registry company's own website even when Canton is not in the headline", () => {
    const story = source({ host: "www.fireblocks.com", url: "https://www.fireblocks.com/blog/release", title: "New custody release" });
    expect(matchingFeedProjects(story, projects)).toEqual(["fireblocks"]);
  });

  it("rejects unrelated prediction-market and local Canton stories", () => {
    expect(isCantonNetworkStory(source({ title: "Hollywood restricts prediction bets" }))).toBe(false);
    expect(isCantonNetworkStory(source({ title: "Canton city council publishes local budget" }))).toBe(false);
    expect(matchingFeedProjects(source({ title: "Fireblocks reports quarterly revenue" }), projects)).toEqual([]);
  });
});

describe("Canton Signal Feed rotation and de-duplication", () => {
  it("wraps around the registry so every company remains in the scan rotation", () => {
    const all = ["p0", "p1", "p2", "p3", "p4"].map((id) => ({ id, name: id, website: "" }));
    expect(selectFeedProjects(all, 3, 3).map((project) => project!.id)).toEqual(["p3", "p4", "p0"]);
  });

  it("merges duplicate URLs and preserves all matched registry companies", () => {
    const items = mergeFeedItems([
      source({ projectIds: ["fireblocks"] }),
      source({ projectIds: ["tradeweb"], description: "A fuller source snippet." }),
    ]);
    expect(items).toHaveLength(1);
    expect(items[0]!.projectIds).toEqual(["fireblocks", "tradeweb"]);
    expect(items[0]!.description).toBe("A fuller source snippet.");
  });
});
