import { describe, expect, it, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { aggregateGithubDays, applyGithubSnapshot, isNewerGithubMetadata, loadGithubSnapshot } from "@/research/github-snapshot";

afterEach(() => vi.unstubAllGlobals());
describe("last-pull GitHub stats", () => {
  it("aligns old and new histories by their real UTC dates without inventing later activity", () => {
    const result = aggregateGithubDays([{ day: [1, 2, 3], dayEnd: "2026-11-24" }, { day: [10, 20, 30], dayEnd: "2026-11-25" }], "2026-11-25");
    expect(result).toEqual({ days: [12, 23], end: "2026-11-24" });
    const source = readFileSync("public/canton/app.js", "utf8");
    const legacyFunction = source.slice(source.indexOf("function observedDaily("), source.indexOf("\nfunction heat("));
    const legacy = runInNewContext(`${legacyFunction}; observedDaily(repos)`, { repos: [
      { analysis: { daily_371: [1, 2, 3], analyzed_at: Date.parse("2026-11-24T00:00:00Z") / 1000 } },
      { analysis: { daily_371: [10, 20, 30], analyzed_at: Date.parse("2026-11-25T00:00:00Z") / 1000 } },
    ] }) as { days: number[]; end: number };
    expect(Array.from(legacy.days)).toEqual([12, 23]);
    expect(new Date(legacy.end).toISOString().slice(0, 10)).toBe("2026-11-24");
    const legacySeries = source.slice(source.indexOf("function observedDaily("), source.indexOf("\nconst analysed ="));
    const points = runInNewContext(`${legacySeries}; series(repos, '7d')`, { G: { generated: "2026-11-25" }, repos: [
      { analysis: { daily_371: [1, 2, 3], analyzed_at: Date.parse("2026-11-24T00:00:00Z") / 1000 } },
      { analysis: { daily_371: [10, 20, 30], analyzed_at: Date.parse("2026-11-25T00:00:00Z") / 1000 } },
    ] }) as { label: string; v: number | null }[];
    expect(Array.from(points, p => p.v)).toEqual([null, null, null, null, 12, 23, null]);
    expect(points.at(-1)?.label).toBe("2026-11-25");
  });
  it("never replaces a new observed repo snapshot with an older cached overlay", () => {
    const repos = [{ full_name: "digital-asset/canton", stars: 75, metadata_observed_at: "2026-11-25T01:00:00Z" }];
    applyGithubSnapshot(repos, { repos: { "digital-asset/canton": [42, 5, "2026-11-24T00:00:00Z"] }, details: { "digital-asset/canton": { d: null, l: null, p: "2026-11-24T00:00:00Z", at: "2026-11-24T01:00:00Z" } } });
    expect(repos[0]?.stars).toBe(75);
    expect(isNewerGithubMetadata("2026-11-25T01:00:00Z", "2026-11-25T01:00:00Z")).toBe(false);
    expect(isNewerGithubMetadata("2026-11-25T01:00:00Z", "2026-11-25T01:01:00Z")).toBe(true);
  });
  it("updates saved metadata, including zero values, while preserving historical analysis", () => {
    const repos = [{ full_name: "Digital-Asset/Canton", stars: 42, forks: 5, description: "old", language: "Scala", analysis: { commits: 100 } }, { full_name: "other/repo", stars: 9 }];
    applyGithubSnapshot(repos, { repos: { "digital-asset/canton": [0, 0, "2026-11-23T00:23:00Z"] }, details: { "digital-asset/canton": { d: null, l: null, p: "2026-11-23T00:23:00Z", at: "2026-11-23T00:24:00Z" } } });
    expect(repos[0]).toMatchObject({ stars: 0, forks: 0, description: "", language: "", pushed_at: "2026-11-23T00:23:00Z", analysis: { commits: 100 } });
    expect(repos[1]?.stars).toBe(9);
  });
  it("bypasses saved browser responses on refresh", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ repos: {}, latest: "2026-11-23T00:23:00Z" }) });
    vi.stubGlobal("fetch", fetcher);
    expect((await loadGithubSnapshot()).latest).toBe("2026-11-23T00:23:00Z");
    expect(fetcher).toHaveBeenCalledWith(expect.stringMatching(/^\/api\/public\/github-snapshots\?refresh=\d+$/), expect.objectContaining({ cache: "no-store" }));
  });
});