import { describe, expect, it } from "vitest";
import {
  BLOG_PER_PAGE,
  around,
  blogPage,
  cleanTitle,
  pickFeatured,
  sameStory,
  summaryText,
  type BlogPost,
} from "./blog-list";

const post = (i: number, o: Partial<BlogPost> = {}): BlogPost => ({
  slug: `p${i}`,
  title: `Post ${i}`,
  description: "",
  source: "",
  sourceType: "muse",
  topic: i % 2 ? "A" : "B",
  impact: null,
  publishedAt: null,
  sortAt: new Date(2e12 - i * 1e6).toISOString(),
  ...o,
});
const all = Array.from({ length: 100 }, (_, i) => post(i));

describe("blog list", () => {
  it("shows every post exactly once across the pages", () => {
    const seen: string[] = [];
    const pages = blogPage(all, { page: 1, q: "", topic: "" }).pages;
    for (let page = 1; page <= pages; page++) {
      const d = blogPage(all, { page, q: "", topic: "" });
      if (d.lead) seen.push(d.lead.slug);
      seen.push(...d.posts.map((p) => p.slug));
    }
    expect(pages).toBe(Math.ceil(100 / BLOG_PER_PAGE));
    expect(seen).toEqual(all.map((p) => p.slug));
  });
  it("filters by topic and every search word, and keeps the page in range", () => {
    const d = blogPage(all, { page: 99, q: "", topic: "A" });
    expect([d.matches, d.page, d.pages, d.lead]).toEqual([50, 3, 3, null]);
    expect(
      blogPage([post(1, { title: "DTCC opens tokenization" }), post(2, { title: "DTCC update" })], {
        page: 1,
        q: "dtcc TOKEN",
        topic: "",
      }).matches,
    ).toBe(1);
    expect(blogPage(all, { page: 1, q: "zzz", topic: "" }).posts).toEqual([]);
  });
  it("fills every page but the last, beside the lead post", () => {
    const d = blogPage(all, { page: 1, q: "", topic: "" });
    expect([d.lead?.slug, d.posts.length]).toEqual(["p0", BLOG_PER_PAGE]);
    expect(blogPage(all.slice(0, 1), { page: 1, q: "", topic: "" })).toMatchObject({
      pages: 1,
      posts: [],
    });
    expect(blogPage([], { page: 1, q: "", topic: "" })).toMatchObject({ pages: 1, lead: null });
  });
  it("shows headlines without a feed time stamp", () => {
    expect(cleanTitle("Signatures on Mainnet · Dec 24, 2026 07:35 AM EST")).toBe(
      "Signatures on Mainnet",
    );
    expect(cleanTitle("Temple · a venue for 2026")).toBe("Temple · a venue for 2026");
  });
  it("features one post per event", () => {
    expect(
      sameStory(
        "Treasury finalizes state stablecoin rules",
        "Treasury finalizes stablecoin oversight rules",
      ),
    ).toBe(true);
    const f = pickFeatured(
      [
        post(1, { impact: "High", title: "Treasury finalizes state stablecoin rules" }),
        post(2, { impact: "High", title: "Treasury finalizes stablecoin oversight rules" }),
        post(3),
      ],
      undefined,
    );
    expect(f.map((p) => p.slug)).toEqual(["p1"]);
  });
  it("turns a roundup summary into plain text", () => {
    expect(
      summaryText(
        "- **Gold clears; USD1 wins** — Aurifex has until January. (CantonNews) - **DTCC passes 100** — more",
        "Gold clears; USD1 wins",
      ),
    ).toBe("Aurifex has until January. (CantonNews)");
    expect(summaryText("Temple - the venue - settled $88 million.", "Weekly recap")).toBe(
      "Temple - the venue - settled $88 million.",
    );
  });
  it("links a post to its neighbours", () => {
    const a = around(all, "p5");
    expect([a.newer?.slug, a.older?.slug]).toEqual(["p4", "p6"]);
    expect(a.related.every((p) => p.topic === "A" && p.slug !== "p5")).toBe(true);
    expect(around(all, "nope").related).toEqual([]);
  });
});
