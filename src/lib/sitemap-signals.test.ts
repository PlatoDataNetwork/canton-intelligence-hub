import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { activityFileDates, newestPerSlug, readAll } from "./sitemap-signals.server";

/* SHARED FILE: identical in every site's repo. */
describe("sitemap signals", () => {
  it("keeps the newest copy of each address, newest first, and skips taken ones", () => {
    const rows = newestPerSlug([
      { title: "Network update", published_at: "2026-12-01T00:00:00Z" },
      { title: "Network  Update!", published_at: "2026-12-03T00:00:00Z" },
      { title: "Release v1", published_at: "2026-12-02T00:00:00Z" },
      { title: "Taken story", published_at: "2026-12-04T00:00:00Z" },
      { title: " ", published_at: null },
    ], new Set(["taken-story"]));
    expect(rows).toEqual([
      { title: "Network  Update!", published_at: "2026-12-03T00:00:00Z" },
      { title: "Release v1", published_at: "2026-12-02T00:00:00Z" },
    ]);
  });

  it("pages through results smaller than the requested batch", async () => {
    const starts: number[] = [];
    const rows = [1, 2, 3, 4, 5];
    const out = await readAll(async (from) => { starts.push(from); return { data: rows.slice(from, from + 2), error: null }; });
    expect(out).toEqual(rows);
    expect(starts).toEqual([0, 2, 4, 5]);
  });

  it("fails instead of emitting a partial sitemap when a later page fails", async () => {
    await expect(readAll(async (from) => from === 0 ? { data: [1], error: null } : { data: null, error: new Error("read failed") })).rejects.toThrow("read failed");
  });

  it("fails the activity files instead of leaving rows out when a read fails", async () => {
    const query = {
      select: () => query, eq: () => query, neq: () => query, order: () => query,
      then: (resolve: (value: unknown) => void) => resolve({ count: 1, error: null }),
      range: async () => ({ data: null, error: new Error("date unavailable") }),
    };
    await expect(activityFileDates({ from: () => query } as unknown as SupabaseClient, true)).rejects.toThrow("date unavailable");
  });
});
