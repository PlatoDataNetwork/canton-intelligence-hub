import { describe, expect, it } from "vitest";
import { SOCIAL_LANES, socialLaneFromSlug, socialLaneSlug, socialSearchSchema } from "./social-lanes";

describe("social lanes", () => {
  it("round-trips every lane through its slug", () => {
    for (const lane of SOCIAL_LANES) expect(socialLaneFromSlug(socialLaneSlug(lane))).toBe(lane);
  });
  it("falls back to Pulse for an unknown or missing tab, and ignores case", () => {
    expect(socialLaneFromSlug("nonsense")).toBe("Pulse");
    expect(socialLaneFromSlug(undefined)).toBe("Pulse");
    expect(socialLaneFromSlug("IDENTIFY")).toBe("Identify");
  });
  it("keeps every filter in the address and drops unknown keys", () => {
    const parsed = socialSearchSchema.parse({ tab: "identify", q: "canton", posture: "amplified", channel: "x", focus: "Banking", tracked: "owned", sort: "followers", type: "developers", scope: "canton_core", organization: "Digital Asset", junk: 1 });
    expect(parsed).toEqual({ tab: "identify", q: "canton", posture: "amplified", channel: "x", focus: "Banking", tracked: "owned", sort: "followers", type: "developers", scope: "canton_core", organization: "Digital Asset" });
  });
});
