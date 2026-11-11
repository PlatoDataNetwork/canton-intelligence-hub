/**
 * loadCloudData's five states, with a stubbed Supabase client, and the banner each one shows. "missing"
 * (PGRST205: Cloud connected, migrations never applied) must serve the snapshot with NO banner; that is the
 * behaviour QUCY's dashboard depends on. Only "error" and "empty" show one.
 */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Resp = { data: unknown[] | null; error: { code?: string; message?: string } | null };
const db = { resp: { data: [], error: null } as Resp };

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({ select: () => ({ limit: async () => db.resp }) }),
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: async () => {},
  }),
}));

const ROW = { collection: "campaigns", id: "c1", data: { name: "Cloud campaign" } };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test-publishable-key");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("loadCloudData states", () => {
  it("off: no env vars, no client", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    const { loadCloudData } = await import("@/dash/cloud");
    expect(await loadCloudData()).toEqual({ state: "off", data: null });
  });
  it("missing: PGRST205 is a setup state, not a failure", async () => {
    db.resp = { data: null, error: { code: "PGRST205", message: "Could not find the table" } };
    const { loadCloudData } = await import("@/dash/cloud");
    expect(await loadCloudData()).toEqual({ state: "missing", data: null });
  });
  it("empty: the table exists with no rows", async () => {
    db.resp = { data: [], error: null };
    const { loadCloudData } = await import("@/dash/cloud");
    expect(await loadCloudData()).toEqual({ state: "empty", data: null });
  });
  it("live: rows come back grouped by collection", async () => {
    db.resp = { data: [ROW], error: null };
    const { loadCloudData } = await import("@/dash/cloud");
    const r = await loadCloudData();
    expect(r.state).toBe("live");
    expect(r.data?.campaigns).toEqual([{ name: "Cloud campaign", id: "c1" }]);
  });
  it("error: any other failure throws, and the caller marks it", async () => {
    db.resp = { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    const { loadCloudData } = await import("@/dash/cloud");
    await expect(loadCloudData()).rejects.toMatchObject({ code: "PGRST301" });
  });
});

describe("the banner, per state", () => {
  const banner = async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { Dashboard } = await import("@/dash/Dashboard");
    const { DATASETS } = await import("./datasets");
    const s = DATASETS.example;
    const r = render(<Dashboard config={s.config} content={s.content} snapshot={s.data} />);
    await act(async () => {
      await new Promise((ok) => setTimeout(ok, 0));
    });
    return r.container.querySelector(".banner")?.textContent ?? null;
  };
  it("missing → no banner, the snapshot shows silently", async () => {
    db.resp = { data: null, error: { code: "PGRST205", message: "Could not find the table" } };
    expect(await banner()).toBeNull();
  });
  it("live → no banner", async () => {
    db.resp = { data: [ROW], error: null };
    expect(await banner()).toBeNull();
  });
  it("empty → banner: the seed has not run", async () => {
    db.resp = { data: [], error: null };
    expect(await banner()).toMatch(/no rows yet/i);
  });
  it("error → banner: live data could not load", async () => {
    db.resp = { data: null, error: { code: "PGRST301", message: "JWT expired" } };
    expect(await banner()).toMatch(/could not load/i);
  });
  it("off → no banner", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    expect(await banner()).toBeNull();
  });
});
