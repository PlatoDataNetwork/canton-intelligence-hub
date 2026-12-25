import { describe, expect, it } from "vitest";
import { VIDEOS, legacyVideoDestination, videoPath, videoShareUrl } from "./video-catalog";

describe("video addresses", () => {
  it("gives every video a distinct address beneath /video", () => {
    expect(VIDEOS.map((video) => videoPath(video.id))).toEqual([
      "/video/canton-intokenization-2min", "/video/canton-in-tokenization", "/video/deepdive", "/video/teaser", "/video/x",
    ]);
    expect(new Set(VIDEOS.map((video) => videoShareUrl(video.id))).size).toBe(5);
    expect(videoShareUrl("teaser")).toBe("https://canton.w3ai.io/video/teaser");
    expect(videoShareUrl("x")).toBe("https://canton.w3ai.io/video/x");
  });
  it("sends unselected legacy links to /media", () => {
    expect(legacyVideoDestination("")).toBe("/media");
    expect(legacyVideoDestination("?video=unknown")).toBe("/media");
  });
  it("preserves campaign tracking when upgrading a previously shared video link", () => {
    expect(legacyVideoDestination("?video=canton-in-tokenization&utm_source=x&utm_campaign=video"))
      .toBe("/video/canton-in-tokenization?utm_source=x&utm_campaign=video");
  });
});