import { describe, expect, it } from "vitest";

import { feedCountLabel } from "@/components/redesign/data";
import { countStories } from "@/lib/feed-total";

describe("Dashboard signal-story count", () => {
  it("shows the stored story total, not the built-in news index", () => {
    expect(feedCountLabel(1230)).toBe("1,230");
  });

  it("shows a dash instead of a number while the total is still loading or unreadable", () => {
    expect(feedCountLabel(null)).toBe("—");
    expect(feedCountLabel(undefined)).toBe("—");
    expect(feedCountLabel(Number.NaN)).toBe("—");
  });
});

describe("Signal story total", () => {
  it("adds official registry stories to saved stories, counting the same story once", () => {
    expect(countStories([
      { url: "https://canton.network/a", title: "A" },
      { url: "https://canton.network/a/?utm=x#top", title: "A again" },
      { url: "https://example.com/b", title: "B" },
    ])).toBe(2);
  });
});
