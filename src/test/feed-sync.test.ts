import { beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ state: {} as Record<string, unknown>, writes: [] as { table: string; rows: any }[] }));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "feed_sync_state" ? { value: env.state } : null }) }) }),
      upsert: async (rows: any) => {
        env.writes.push({ table, rows });
        if (table === "feed_sync_state") env.state = rows.value;
        return { error: null };
      },
    }),
  },
}));

vi.mock("@/research/muse-sync.server", () => ({ syncMuse: vi.fn(async () => 0) }));
vi.mock("@/research/feed.server", () => ({ scanCantonFeed: vi.fn(async () => ({ items: [], meta: { nextCursor: 7, failed: 0 } })) }));

import { GITHUB_OWNERS_PER_RUN, GITHUB_RESYNC_MS, RUN_BUDGET_MS, WEB_BATCH, dueOwners, eventToRow, runFeedSync } from "@/research/feed-sync.server";
import { scanCantonFeed } from "@/research/feed.server";
import { syncMuse } from "@/research/muse-sync.server";

const owners = [{ login: "a", projectIds: ["pa"] }, { login: "b", projectIds: ["pb"] }];

const stateWrites = () => env.writes.filter((w) => w.table === "feed_sync_state").map((w) => w.rows.value);

describe("scheduled feed run", () => {
  beforeEach(() => {
    env.state = {};
    env.writes.length = 0;
    vi.mocked(scanCantonFeed).mockClear();
    vi.mocked(syncMuse).mockClear();
    process.env["LOVABLE_API_KEY"] = "test-key";
    process.env["GITHUB_API_KEY"] = "test-gh";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
  });

  it("pulls Muse first, scans websites inside the scheduler's patience and releases its lock", async () => {
    const report = await runFeedSync();
    if ("skipped" in report) throw new Error(`run was skipped: ${report.skipped}`);
    expect(syncMuse).toHaveBeenCalledTimes(1);
    expect(scanCantonFeed).toHaveBeenCalledTimes(1);
    const options = vi.mocked(scanCantonFeed).mock.calls[0]![2];
    expect(options?.batchSize).toBe(WEB_BATCH);
    expect(options?.budgetMs).toBeGreaterThan(0);
    expect(options?.budgetMs).toBeLessThanOrEqual(RUN_BUDGET_MS);
    const last = stateWrites().at(-1) as { lockUntil: number; lastRun?: string };
    expect(last.lockUntil).toBe(0);
    expect(last.lastRun).toBeTruthy();
    expect(report.muse).toBe(0);
  });

  it("alternates the slow phases so one run never stacks both", async () => {
    await runFeedSync();
    const second = await runFeedSync();
    if ("skipped" in second) throw new Error(`run was skipped: ${second.skipped}`);
    expect(scanCantonFeed).toHaveBeenCalledTimes(1);
    expect(second.owners).toBe(GITHUB_OWNERS_PER_RUN);
    expect((stateWrites().at(-1) as { ghSynced?: Record<string, string> }).ghSynced).toBeTruthy();
  });
});

describe("GitHub feed sync", () => {
  it("syncs each account at most about once per hour", () => {
    const now = Date.parse("2026-11-12T12:00:00Z");
    const synced = { a: new Date(now - 10 * 60_000).toISOString(), b: new Date(now - GITHUB_RESYNC_MS).toISOString() };
    expect(dueOwners(owners, synced, now).map((o) => o.login)).toEqual(["b"]);
  });
  it("turns a push into a dated contribution card for the owning project", () => {
    const row = eventToRow({ id: "1", type: "PushEvent", created_at: "2026-11-12T09:00:00Z", repo: { name: "canton-network/splice" }, payload: { ref: "refs/heads/main", size: 2, commits: [{ message: "fix\nbody" }, { message: "feat" }] } }, owners[0]!);
    expect(row?.title).toBe("canton-network/splice: 2 commits pushed to main");
    expect(row?.project_ids).toEqual(["pa"]);
    expect(row?.published_at).toBe("2026-11-12T09:00:00Z");
  });
  it("drops pushes to repositories unrelated to Canton", () => {
    const row = eventToRow({ id: "2", type: "PushEvent", created_at: "2026-11-12T09:00:00Z", repo: { name: "microsoft/vscode" }, payload: { ref: "refs/heads/main", size: 1, commits: [] } }, owners[0]!);
    expect(row).toBeNull();
  });
});
