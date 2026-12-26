import { describe, expect, it } from "vitest";
import core from "../../public/canton/research/core-2026.json";
import library from "../../public/canton/research/library-2026.json";
import rwa from "../../public/canton/research/rwa-2026.json";
import validators from "../../public/canton/research/validators-2026.json";
import deepdives from "../../public/canton/research/deepdives-2026.json";
import { RESEARCH_SEO_IDS, researchSeo } from "./research-seo";

const catalog = [...core, ...library, ...rwa, ...validators].map((a) => a.id);

describe("research search metadata", () => {
  it("covers every article outside the deep dives, and nothing else", () => {
    expect([...RESEARCH_SEO_IDS].sort()).toEqual([...new Set(catalog)].sort());
  });
  it("has unique titles and descriptions that fit in search results", () => {
    const rows = RESEARCH_SEO_IDS.map((id) => researchSeo(id)!);
    expect(new Set([...rows.map((r) => r.title), ...deepdives.map((d) => d.title)]).size).toBe(rows.length + deepdives.length);
    expect(new Set(rows.map((r) => r.description)).size).toBe(rows.length);
    expect(rows.filter((r) => r.title.length > 60).map((r) => r.title)).toEqual([]);
    expect(rows.filter((r) => r.description.length > 160 || r.description.length < 100).map((r) => [r.description.length, r.description])).toEqual([]);
  });
  it("returns nothing for an unknown id", () => {
    expect(researchSeo("nope")).toBeNull();
    expect(researchSeo("constructor")).toBeNull();
  });
});
