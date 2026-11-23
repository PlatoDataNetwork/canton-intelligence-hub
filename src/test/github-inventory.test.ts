import { describe, expect, it } from "vitest";
import { mergeGithubContributors } from "@/research/github-inventory.server";
import { githubPageComplete } from "@/research/github-events-policy";
import { githubEventRow } from "@/research/github-events.server";

describe("verified developer coverage", () => {
  it("adds all verified contributor accounts and maps them to their Registry company", () => {
    const result = mergeGithubContributors([{ full_name: "digital-asset/canton", contributors: [{ login: "Verified-Developer" }, { login: "Verified-Developer" }, { name: "Unverified Name" }] }]);
    expect(result.filter((r) => r.login === "verified-developer")).toHaveLength(1);
    expect(result.find((r) => r.login === "verified-developer")).toEqual({ login: "verified-developer", projectIds: ["digital-asset"], developer: true });
    expect(result.some((r) => r.login === "unverified-name")).toBe(false);
  });
  it("does not discard issue updates that were previously ignored", () => {
    const row = githubEventRow({ id: "issue-1", type: "IssuesEvent", created_at: "2026-11-23T00:10:00Z", repo: { name: "digital-asset/canton" }, payload: { action: "opened", issue: { html_url: "https://github.com/digital-asset/canton/issues/42", title: "Test", body: "Factual issue description" } } }, { login: "verified-developer", projectIds: ["digital-asset"] });
    expect(row?.url).toBe("https://github.com/digital-asset/canton/issues/42");
    expect(row?.published_at).toBe("2026-11-23T00:10:00Z");
    expect(row?.project_ids).toEqual(["digital-asset"]);
  });
  it("stops at a known event instead of re-pulling old pages every hour", () => {
    const ids = Array.from({ length: 100 }, (_, i) => String(i));
    expect(githubPageComplete(ids, 1, "50")).toBe(true);
    expect(githubPageComplete(ids, 1, "older")).toBe(false);
    expect(githubPageComplete(ids, 3, "older")).toBe(true);
  });
});