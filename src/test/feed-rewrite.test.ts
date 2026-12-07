import { beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({
  sourceTypes: [] as string[],
  limit: 0,
  writes: [] as Record<string, unknown>[],
  failCandidates: false,
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "feed_sync_state") return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
        upsert: async (row: { value: Record<string, unknown> }) => { env.writes.push(row.value); return { error: null }; },
      };
      if (table === "feed_articles") return {
        select: () => ({ range: async () => ({ data: [] }) }),
      };
      if (table === "feed_items") return {
        select: () => ({
          in: (_column: string, sourceTypes: string[]) => {
            env.sourceTypes = sourceTypes;
            return {
              order: () => ({
                limit: async (limit: number) => {
                  env.limit = limit;
                  if (env.failCandidates) throw new Error("candidate query failed");
                  return { data: [] };
                },
              }),
            };
          },
        }),
      };
      throw new Error(`Unexpected table: ${table}`);
    },
  },
}));

import { runRewriteBatch } from "@/research/rewrite.server";

describe("feed rewrite backlog", () => {
  beforeEach(() => {
    env.sourceTypes = [];
    env.limit = 0;
    env.writes = [];
    env.failCandidates = false;
  });

  it("selects web and news before applying the candidate limit, excluding GitHub and briefings", async () => {
    await runRewriteBatch(new Request("https://example.test/api/public/feed-rewrite"), { urls: [] });
    expect(env.sourceTypes).toEqual(["web", "news"]);
    expect(env.limit).toBe(5000);
  });

  it("releases the batch lock when candidate selection fails", async () => {
    env.failCandidates = true;
    await expect(runRewriteBatch(new Request("https://example.test/api/public/feed-rewrite"), { urls: [] })).rejects.toThrow("candidate query failed");
    expect(env.writes).toHaveLength(2);
    expect(env.writes[0]?.["lockUntil"]).toEqual(expect.any(Number));
    expect(env.writes[1]?.["lockUntil"]).toBe(0);
  });
});
