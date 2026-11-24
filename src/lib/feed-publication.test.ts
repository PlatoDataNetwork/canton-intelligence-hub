import { describe, expect, it } from "vitest";
import { hasArticleBody, isPublishedSignal } from "./feed-publication";

describe("completed Signal publication", () => {
  const url = "https://www.bitkub.com/en/blog/partnership-bitkub-and-canton-2026nov04-Ob9rkqTN5BLlIVLj4NcVyB";
  it("withholds Bitkub until its rewrite is stored", () => {
    expect(isPublishedSignal({ url, source_type: "web" }, new Set())).toBe(false);
    expect(isPublishedSignal({ url, source_type: "web" }, new Set([url]))).toBe(true);
  });
  it("does not exempt official RSS or briefings from readiness", () => {
    for (const source_type of ["site", "muse"]) expect(isPublishedSignal({ url, source_type }, new Set())).toBe(false);
  });
  it("keeps GitHub activity visible without a news rewrite", () => {
    expect(isPublishedSignal({ url: "https://github.com/example/repo/commit/abc", source_type: "github" }, new Set())).toBe(true);
  });
  it("rejects missing and blank article bodies", () => {
    for (const article of [null, {}, { markdown: "   " }]) expect(hasArticleBody(article)).toBe(false);
    expect(hasArticleBody({ markdown: "A completed, sourced report." })).toBe(true);
  });
});