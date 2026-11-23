import { describe, expect, it } from "vitest";
import accounts from "@/research/github-accounts.json";
import sources from "@/research/feed-sources.json";
import { DAILY_GITHUB_MS, githubOwners, githubPool, selectGithubDue } from "@/research/github-policy";
import { eventToRow } from "@/research/feed-sync.server";

describe("complete GitHub coverage", () => {
  it("includes every linked Registry account and every known developer owner, without duplicates", () => {
    const owners = githubOwners();
    const logins = owners.map((o) => o.login);
    expect(new Set(logins).size).toBe(logins.length);
    for (const login of [...accounts, ...sources.github.map((o) => o.login)]) expect(logins).toContain(login.toLowerCase());
    expect(owners.find((o) => o.login === "digital-asset")?.projectIds).toEqual(["digital-asset"]);
  });
  it("makes accounts and repos due before 24 hours", () => {
    const now = Date.parse("2026-11-23T00:00:00Z");
    expect(DAILY_GITHUB_MS).toBeLessThan(24 * 60 * 60_000);
    expect(selectGithubDue(["dev", "company"], { dev: "2026-11-22T00:00:00Z", company: "2026-11-22T23:00:00Z" }, {}, now, DAILY_GITHUB_MS, 6)).toEqual(["dev"]);
  });
  it("does not let a failed unavailable account block available accounts", () => {
    const now = Date.parse("2026-11-23T00:00:00Z");
    expect(selectGithubDue(["removed", "working"], {}, { removed: "2026-11-22T23:59:00Z" }, now, DAILY_GITHUB_MS, 1)).toEqual(["working"]);
  });
  it("keeps modern pushes with no commit count, retaining exact source time and project", () => {
    const row = eventToRow({ id: "modern", type: "PushEvent", created_at: "2026-11-22T23:55:00Z", repo: { name: "canton-network/wallet" }, payload: { ref: "refs/heads/main", head: "abc" } }, { login: "canton-network", projectIds: ["canton-network"] });
    expect(row?.url).toBe("https://github.com/canton-network/wallet/commits/main");
    expect(row?.published_at).toBe("2026-11-22T23:55:00Z");
    expect(row?.project_ids).toEqual(["canton-network"]);
  });
  it("never runs more than six outbound tasks concurrently", async () => {
    let active = 0, maximum = 0;
    const result = await githubPool(Array.from({ length: 40 }, (_, i) => i), async (i) => {
      active++; maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--; return i;
    });
    expect(maximum).toBe(6);
    expect(result).toHaveLength(40);
  });
});