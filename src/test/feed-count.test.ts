import { describe, expect, it } from "vitest";

import { feedCountLabel } from "@/components/redesign/data";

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
