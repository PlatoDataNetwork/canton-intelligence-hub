import { describe, expect, it } from "vitest";
import { canonicalFor } from "./seo";
describe("canonicalFor", () => {
  it("uses canton.w3ai.io for public pages", () => expect(canonicalFor("/about/")).toBe("https://canton.w3ai.io/about"));
  it("self-references feed stories", () => expect(canonicalFor("/feed/x")).toBe("https://canton.w3ai.io/feed/x"));
  it("skips non-indexable routes", () => expect(canonicalFor("/proposal")).toBeNull());
});
