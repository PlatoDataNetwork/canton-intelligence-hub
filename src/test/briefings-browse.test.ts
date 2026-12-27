import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPANIES, briefingRows, buildBriefing, feedStories, type BriefingRow, type FeedRow, type RegistryData } from "@/briefings/build";
import { browseSearch, categoryGroups, filterRows, leadRows, neighbours, searchQuestion, searchRows, sortRows } from "@/briefings/browse";
import { researchSearchBody } from "@/research/research-search-schema";

const registry = JSON.parse(readFileSync("public/canton/data/registry.json", "utf8")) as RegistryData;
const row = (slug: string, name: string, category: string, date = "", extra: Partial<BriefingRow> = {}): BriefingRow =>
  ({ slug, name, category, line: "", logo: null, website: null, roles: [], headline: date ? { title: `${name} joins Canton Network`, url: `https://example.com/${slug}`, date, source: "example.com" } : null, ...extra });
const rows = [row("zeta", "Zeta", "Custody", "2026-12-01"), row("alpha", "alpha bank", "Wallet", "", { line: "Tokenized deposits", roles: ["Super validator"] }), row("mid", "Mid", "Custody", "2026-12-20"), row("old", "Old", "Wallet", "2026-11-02")];
const feed = (title: string, published_at: string, ids: string[], url = `https://news.example/${published_at}`): FeedRow => ({ title, url, host: "www.news.example", published_at, project_ids: ids });

describe("briefings index: search, filter and order", () => {
  it("searches name, tagline, category and network role, every word required", () => {
    expect(searchRows(rows, "ALPHA").map((r) => r.slug)).toEqual(["alpha"]);
    expect(searchRows(rows, "tokenized").map((r) => r.slug)).toEqual(["alpha"]);
    expect(searchRows(rows, "custody").map((r) => r.slug)).toEqual(["zeta", "mid"]);
    expect(searchRows(rows, "super validator").map((r) => r.slug)).toEqual(["alpha"]);
    expect(searchRows(rows, "custody alpha")).toEqual([]);
    expect(searchRows(rows, "  ")).toBe(rows);
  });
  it("combines the search with a category", () => { expect(filterRows(rows, "", "Wallet").map((r) => r.slug)).toEqual(["alpha", "old"]); expect(filterRows(rows, "old", "Custody")).toEqual([]); });
  it("keeps the published order by default, and sorts by newest headline or name", () => {
    expect(sortRows(rows, "default")).toBe(rows);
    expect(sortRows(rows, "news").map((r) => r.slug)).toEqual(["mid", "zeta", "old", "alpha"]);
    expect(sortRows(rows, "az").map((r) => r.slug)).toEqual(["alpha", "mid", "old", "zeta"]);
  });
  it("shows the largest categories as chips and moves the rest to More only when there are many", () => {
    expect(categoryGroups(rows)).toEqual({ chips: ["Custody", "Wallet"], more: [] });
    const many = Array.from({ length: 12 }, (_, i) => row(`c${i}`, `C${i}`, `Cat ${String(i).padStart(2, "0")}`)).concat(row("x", "X", "Cat 11"));
    const g = categoryGroups(many);
    expect(g.chips).toHaveLength(8); expect(g.chips[0]).toBe("Cat 11"); expect(g.more).toEqual(["Cat 07", "Cat 08", "Cat 09", "Cat 10"]);
  });
  it("steps to the previous and next company in the order on screen", () => {
    const shown = sortRows(rows, "az");
    expect(neighbours(shown, "mid")).toEqual({ prev: shown[0], next: shown[2] });
    expect(neighbours(shown, "alpha").prev).toBeNull(); expect(neighbours(shown, "zeta").next).toBeNull(); expect(neighbours(shown, "nope")).toEqual({ prev: null, next: null });
  });
  it("keeps only filled-in values in the address", () => {
    expect(browseSearch({ q: "", cat: "", sort: "default", company: "" })).toEqual({});
    expect(browseSearch({ q: "bank", cat: "Wallet", sort: "az", company: "DTCC", other: 1 })).toEqual({ q: "bank", cat: "Wallet", sort: "az", company: "dtcc" });
    expect(browseSearch({ sort: "trending", company: ["x"] })).toEqual({});
  });
  it("asks the web search for the quoted company name", () => { expect(searchQuestion("Digital Asset")).toBe('"Digital Asset" Canton Network'); });
});

describe("briefings index: headlines", () => {
  it("picks In the news strictly by headline date and leaves it out when there is none", () => {
    expect(leadRows(rows).map((r) => r.slug)).toEqual(["mid", "zeta", "old"]);
    expect(leadRows([...rows, row("a", "A", "X", "2026-12-25"), row("b", "B", "X", "2026-10-01"), row("c", "C", "X", "2026-12-26")]).map((r) => r.slug)).toEqual(["c", "a", "mid", "zeta", "old"]);
    expect(leadRows([...rows, row("a", "A", "X", "2026-12-25")])).toHaveLength(3);
    expect(leadRows(rows.map((r) => ({ ...r, headline: null })))).toEqual([]);
    const shared = { title: "Zeta and Mid complete a Canton pilot", url: "https://example.com/shared", date: "2026-12-30", source: "example.com" };
    expect(leadRows(rows.map((r) => (r.slug === "zeta" || r.slug === "mid" ? { ...r, headline: shared } : r))).map((r) => r.slug)).toEqual(["zeta", "old"]);
    expect(leadRows([row("u", "U", "X", "", { headline: { title: "Undated story about Canton", url: "https://e.com", date: "", source: "e.com" } })])).toEqual([]);
  });
  it("gives every company a card with real stored details and never the adoption stage", () => {
    const cards = briefingRows(registry);
    expect(cards.map((c) => c.slug)).toEqual(COMPANIES.map((c) => c.slug));
    for (const c of cards) { expect(Object.keys(c).sort()).toEqual(["category", "headline", "line", "logo", "name", "roles", "slug", "website"]); expect(c.name).toBeTruthy(); expect(c.roles.length).toBe(new Set(c.roles).size); if (c.logo) expect(c.logo).toMatch(/^https?:\/\//); }
  });
  it("shows the same newest headline as the company's own briefing", () => {
    const stories = [
      feed("Copper named Canton Coin custodian by Tharimmune", "2030-01-05T10:00:00Z", ["copper"]),
      feed("A pilot that settles copper trades on Canton", "2030-01-09T10:00:00Z", ["copper"]),
      feed("Copper expands Canton custody… read more", "2030-01-08T10:00:00Z", ["copper"]),
      feed("DTCC and Digital Asset widen Canton collateral pilot", "2030-01-07T10:00:00Z", ["dtcc", "digital-asset"]),
    ];
    const cards = new Map(briefingRows(registry, stories).map((c) => [c.slug, c]));
    expect(cards.get("copper")?.headline).toEqual({ title: "Copper named Canton Coin custodian by Tharimmune", url: "https://news.example/2030-01-05T10:00:00Z", date: "2030-01-05", source: "news.example" });
    expect(cards.get("dtcc")?.headline?.title).toBe("DTCC and Digital Asset widen Canton collateral pilot");
    expect(cards.get("digital-asset")?.headline?.date).toBe("2030-01-07");
    for (const e of COMPANIES) {
      const c = registry.projects.find((p) => p.id === e.id)!, own = feedStories(stories.filter((s) => s.project_ids?.includes(e.id)), c);
      expect(cards.get(e.slug)?.headline ?? null, e.slug).toEqual(buildBriefing(e, registry, { stories: own })?.stories[0] ?? null);
    }
  });
  it("reads no more of a company's stories than its briefing does", () => {
    const newer = Array.from({ length: 30 }, (_, i) => feed(`Market wrap number ${i} without the name`, `2030-02-${String(28 - (i % 28)).padStart(2, "0")}T00:00:00Z`, ["copper"], `https://news.example/n${i}`));
    const cards = briefingRows(registry, [...newer, feed("Copper named Canton Coin custodian by Tharimmune", "2030-01-05T10:00:00Z", ["copper"])]);
    expect(cards.find((c) => c.slug === "copper")?.headline?.date ?? "").not.toBe("2030-01-05");
  });
});

describe("research search request", () => {
  const ok = (body: unknown) => researchSearchBody.safeParse(body).success;
  it("accepts a month or a year and leaves earlier callers unchanged", () => {
    expect(researchSearchBody.parse({ question: "x", count: 100 })).toEqual({ question: "x", count: 100 });
    expect(ok({ question: "x", freshness: "month" })).toBe(true); expect(ok({ question: "x", freshness: "year" })).toBe(true);
  });
  it("refuses any other freshness", () => { for (const f of ["day", "week", "all", "2020-01-01to2026-01-01", "", 12, null]) expect(ok({ question: "x", freshness: f }), String(f)).toBe(false); });
});
