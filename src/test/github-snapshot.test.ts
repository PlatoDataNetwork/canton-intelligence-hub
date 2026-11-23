import { describe, expect, it, vi, afterEach } from "vitest";
import { applyGithubSnapshot, loadGithubSnapshot } from "@/research/github-snapshot";

afterEach(() => vi.unstubAllGlobals());
describe("last-pull GitHub stats", () => {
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