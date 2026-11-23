import { describe, expect, it } from "vitest";
import { buildBriefing, parseBullets, pickCandidates, type BriefCandidate } from "@/research/briefing";

const c = (id: string, o: Partial<BriefCandidate> = {}): BriefCandidate => ({ id, url: `https://ex.com/${id}`, title: `Title ${id}`, description: "d", host: "ex.com", source_type: "web", project_ids: [`p-${id}`], published_at: "2026-11-23T10:00:00Z", meta: {}, ...o });

describe("briefing", () => {
  it("ranks official Canton news first and skips used items", () => {
    const rows = [c("a"), c("b", { host: "www.canton.network", project_ids: [] }), c("u"), c("g", { source_type: "github", title: "x released v1" })];
    const out = pickCandidates(rows, new Set(["u"]));
    expect(out.map((r) => r.id)).toEqual(["b", "a", "g"]);
  });
  it("caps at 4 headlines and one per project", () => {
    const rows = ["1", "2", "3", "4", "5"].map((i) => c(i)).concat(c("dup", { project_ids: ["p-1"] }));
    expect(pickCandidates(rows, new Set())).toHaveLength(4);
    expect(pickCandidates(rows, new Set()).some((r) => r.id === "dup")).toBe(false);
  });
  it("drops bullets that point at no real source", () => {
    const t = "Alpha launches pilot ||| According to ex.com, Alpha launched a pilot with two banks this week. ||| 1\nBad ||| short ||| 9";
    expect(parseBullets(t, 3)).toHaveLength(1);
  });
  it("needs at least 3 headlines and attributes every one", () => {
    const cands = [c("a"), c("b"), c("c")];
    const s = (n: number) => ({ headline: `Headline number ${n}`, summary: "x".repeat(50), index: n });
    expect(buildBriefing([s(0), s(1)], cands, new Date())).toBeNull();
    const b = buildBriefing([s(0), s(1), s(2)], cands, new Date("2026-11-23T15:00:00Z"))!;
    expect(b.links.map((l) => l.url)).toEqual(cands.map((x) => x.url));
    expect(b.markdown).toContain("Original sources:");
    expect(b.markdown).toContain("10:00 AM ET");
  });
});
