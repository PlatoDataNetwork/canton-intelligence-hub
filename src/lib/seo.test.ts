import { describe, expect, it } from "vitest";
import { canonicalFor } from "./seo";
describe("canonicalFor", () => {
  it("uses canton.w3ai.io for public pages", () => expect(canonicalFor("/about/")).toBe("https://canton.w3ai.io/about"));
  it("self-references feed stories", () => expect(canonicalFor("/feed/x")).toBe("https://canton.w3ai.io/feed/x"));
  it("keeps search self-canonical", () => expect(canonicalFor("/app/search")).toBe("https://canton.w3ai.io/app/search"));
  it("skips non-indexable routes", () => expect(canonicalFor("/proposal")).toBeNull());
});
import { INDEXABLE_PATHS } from "./seo";
it("search results are not in the sitemap list", () => expect(INDEXABLE_PATHS).not.toContain("/app/search"));
