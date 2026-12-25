import { describe, expect, it } from "vitest";
import { researchResultPage } from "@/components/dashboard/ResearchWebResults";

describe("research source pagination", () => {
  const sources = Array.from({ length: 25 }, (_, n) => n + 1);
  it("keeps every source beyond the original eight-result limit", () => {
    const pages = [1, 2, 3, 4].map((page) => researchResultPage(sources, page));
    expect(pages.flatMap((page) => page.results)).toEqual(sources);
    expect(pages.map((page) => page.results.length)).toEqual([8, 8, 8, 1]);
    expect(pages[3]?.pages).toBe(4);
  });
  it("bounds navigation at the first and last pages", () => {
    expect(researchResultPage(sources, 0).page).toBe(1);
    expect(researchResultPage(sources, 99).page).toBe(4);
    expect(researchResultPage([], 2)).toEqual({ page: 1, pages: 1, results: [] });
  });
});