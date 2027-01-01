import { describe, expect, it } from "vitest";
import { VIDEOS, legacyVideoDestination, videoPath, videoShareUrl } from "./video-catalog";

describe("video addresses", () => {
  it("gives every video a distinct address beneath /media", () => {
    expect(VIDEOS.map((video) => videoPath(video.id))).toEqual([
      "/media/canton-intokenization-2min", "/media/canton-in-tokenization", "/media/deepdive", "/media/teaser", "/media/x",
      "/media/contemporary-canton", "/media/contemporary-money", "/media/contemporary-consensus", "/media/contemporary-satoshi", "/media/contemporary-exchange", "/media/contemporary-collectibles", "/media/contemporary-agents", "/media/contemporary-assets", "/media/contemporary-pivot", "/media/contemporary-bitcoin", "/media/contemporary-meat", "/media/contemporary-cardano", "/media/contemporary-solana", "/media/contemporary-casper", "/media/contemporary-bittensor", "/media/contemporary-avalanche",
    ]);
    expect(new Set(VIDEOS.map((video) => videoShareUrl(video.id))).size).toBe(21);
    expect(videoShareUrl("teaser")).toBe("https://canton.w3ai.io/media/teaser");
    expect(videoShareUrl("x")).toBe("https://canton.w3ai.io/media/x");
  });
  it("keeps the original publishers and appends the cartoons in order, the Canton one leading", () => {
    expect(VIDEOS.slice(0, 5).map((v) => v.publisher)).toEqual(Array(5).fill("Canton Signals"));
    expect(VIDEOS.slice(5).map((v) => [v.id, v.publisher, v.duration])).toEqual([
      ["contemporary-canton", "Infiniti Markets", "1:06"],
      ["contemporary-money", "Infiniti Markets", "1:06"],
      ["contemporary-consensus", "Infiniti Markets", "1:06"],
      ["contemporary-satoshi", "Infiniti Markets", "1:09"],
      ["contemporary-exchange", "Infiniti Markets", "1:06"],
      ["contemporary-collectibles", "Infiniti Markets", "1:03"],
      ["contemporary-agents", "Infiniti Markets", "1:01"],
      ["contemporary-assets", "Infiniti Markets", "1:03"],
      ["contemporary-pivot", "Infiniti Markets", "1:04"],
      ["contemporary-bitcoin", "Infiniti Markets", "1:07"],
      ["contemporary-meat", "Infiniti Markets", "0:54"],
      ["contemporary-cardano", "Infiniti Markets", "1:06"],
      ["contemporary-solana", "Infiniti Markets", "1:06"],
      ["contemporary-casper", "Infiniti Markets", "1:07"],
      ["contemporary-bittensor", "Infiniti Markets", "1:05"],
      ["contemporary-avalanche", "Infiniti Markets", "1:04"],
    ]);
  });
  it("sends unselected legacy links to /media", () => {
    expect(legacyVideoDestination("")).toBe("/media");
    expect(legacyVideoDestination("?video=unknown")).toBe("/media");
  });
  it("preserves campaign tracking when upgrading a previously shared video link", () => {
    expect(legacyVideoDestination("?video=canton-in-tokenization&utm_source=x&utm_campaign=video"))
      .toBe("/media/canton-in-tokenization?utm_source=x&utm_campaign=video");
  });
});