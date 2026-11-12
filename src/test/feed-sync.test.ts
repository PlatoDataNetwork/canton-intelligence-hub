import { describe, expect, it } from "vitest";
import { dueOwners, eventToRow, GITHUB_RESYNC_MS } from "@/research/feed-sync.server";

const owners = [{ login: "a", projectIds: ["pa"] }, { login: "b", projectIds: ["pb"] }];
describe("GitHub feed sync", () => {
  it("syncs each account at most once per day", () => {
    const now = Date.parse("2026-11-12T12:00:00Z");
    const synced = { a: new Date(now - 3600_000).toISOString(), b: new Date(now - GITHUB_RESYNC_MS).toISOString() };
    expect(dueOwners(owners, synced, now).map((o) => o.login)).toEqual(["b"]);
  });
  it("turns a push into a dated contribution card for the owning project", () => {
    const row = eventToRow({ id: "1", type: "PushEvent", created_at: "2026-11-12T09:00:00Z", repo: { name: "a/x" }, payload: { ref: "refs/heads/main", size: 2, commits: [{ message: "fix\nbody" }, { message: "feat" }] } }, owners[0]!);
    expect(row?.title).toBe("a/x: 2 commits pushed to main");
    expect(row?.project_ids).toEqual(["pa"]);
    expect(row?.published_at).toBe("2026-11-12T09:00:00Z");
  });
});
