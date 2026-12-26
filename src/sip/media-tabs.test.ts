import { describe, expect, it } from "vitest";
import { TABS, channelHead, channelKey, channelSlug } from "./media-tabs";
import { isNativePath, navKey } from "@/components/dashboard/nav";
import { mapPath } from "./router-shim";

const SITE = "https://canton.w3ai.io";
const spellings = (key: string) => [key, channelSlug(key), key.toUpperCase(), channelSlug(key).toUpperCase()];

describe("CIP Media channel addresses", () => {
  it("every channel address, in every accepted spelling, is drawn by the CIP Media page and not the Overview", () => {
    for (const tab of TABS) for (const s of spellings(tab.key)) for (const end of ["", "/"]) {
      const path = `/cip-media/${s}${end}`;
      expect(isNativePath(path), path).toBe(true);
      expect(navKey(path.slice(1)), path).toBe("cip-media");
      expect(channelKey(s), path).toBe(tab.key);
    }
    expect(isNativePath("/cip-media")).toBe(true);
  });

  it("a chip opens its own channel address, All included", () => {
    for (const tab of TABS) expect(mapPath(`/media/${channelSlug(tab.key)}`)).toBe(`/cip-media/${channelSlug(tab.key)}`);
    expect(TABS.some((t) => t.key === "all")).toBe(true);
    expect(mapPath("/media/all")).toBe("/cip-media/all");
  });

  it("each channel has its own title and description and one canonical to its clean spelling", () => {
    const titles = new Set<string>();
    for (const tab of TABS) {
      const heads = spellings(tab.key).map((s) => channelHead(s, SITE));
      for (const head of heads) {
        expect(head?.canonical).toBe(`${SITE}/cip-media/${channelSlug(tab.key)}`);
        expect(head?.description).toBe(tab.description);
        expect(head?.title).toContain("CIP Media");
        if (tab.key !== "all") expect(head?.title).toContain(tab.title);
      }
      titles.add(heads[0]?.title ?? "");
    }
    expect(titles.size).toBe(TABS.length);
  });

  it("a made-up channel has no head of its own", () => {
    expect(channelHead("zz", SITE)).toBeNull();
    expect(channelKey("zz")).toBeNull();
  });

  it("the other native pages with a sub-address stay native", () => {
    for (const path of ["/developers/gh-someone", "/asset/canton-coin", "/intelligence/some-story", "/signals/some-story"]) expect(isNativePath(path), path).toBe(true);
  });
});
