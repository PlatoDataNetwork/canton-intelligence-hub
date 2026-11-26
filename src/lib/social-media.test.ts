import { describe, expect, it } from "vitest";
import { SOCIAL_BRIEFING_IMAGES, SOCIAL_BRIEFING_VIDEOS, socialBriefingImage } from "./social-media";

describe("supplied briefing media", () => {
  it("retains all eight supplied images in the rotation", () => {
    expect(SOCIAL_BRIEFING_IMAGES).toHaveLength(8);
    expect(new Set(Array.from({ length: 8 }, (_, i) => socialBriefingImage(i).asset.asset_id)).size).toBe(8);
  });
  it("wraps the rotation after the eighth image", () => {
    expect(socialBriefingImage(8).id).toBe("signal-orbit");
    expect(socialBriefingImage(9).id).toBe("trading-green");
  });
  it("retains both videos with MP4 delivery copies", () => {
    expect(SOCIAL_BRIEFING_VIDEOS).toHaveLength(2);
    expect(SOCIAL_BRIEFING_VIDEOS.every((video) => video.asset.content_type === "video/mp4")).toBe(true);
  });
  it("rejects invalid sequence values", () => {
    for (const value of [-1, 0.5, NaN, Infinity]) expect(() => socialBriefingImage(value)).toThrow();
  });
});