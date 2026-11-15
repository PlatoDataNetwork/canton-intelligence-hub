import { afterEach, describe, expect, it, vi } from "vitest";
import { usableSnapshots } from "@/research/cip-snapshots";

const q = (price: number) => [{ id: "canton-network", current_price: price, market_cap: 1e9, total_volume: 1e6, price_change_percentage_24h: 0 }];
const ok = (day: string, price = 0.1) => ({ day, captured_at: `${day}T00:00:00Z`, markets: q(price) });
const bad = (day: string) => ({ day, captured_at: `${day}T00:00:00Z`, markets: { validators: 412 } });
const days = (rows: { day: string }[]) => rows.map(r => r.day);

describe("Canton Index stored observations", () => {
  it("keeps all valid observations", () => expect(days(usableSnapshots([ok("2026-11-10"), ok("2026-11-11")]))).toEqual(["2026-11-10", "2026-11-11"]));
  it("skips one malformed observation", () => expect(days(usableSnapshots([ok("2026-11-10"), bad("2026-11-11"), ok("2026-11-12")]))).toEqual(["2026-11-10", "2026-11-12"]));
  it("skips several malformed observations", () => expect(days(usableSnapshots([bad("a"), ok("2026-11-12"), { day: "b", markets: null }, { day: "c", markets: q(0) }]))).toEqual(["2026-11-12"]));
  it("returns nothing when every observation is malformed", () => expect(usableSnapshots([bad("a"), bad("b")])).toEqual([]));
  it("returns nothing for an empty collection", () => expect(usableSnapshots([])).toEqual([]));
  it("keeps valid order around malformed records", () => expect(days(usableSnapshots([ok("2026-11-09"), bad("x"), ok("2026-11-10"), bad("y"), ok("2026-11-11")]))).toEqual(["2026-11-09", "2026-11-10", "2026-11-11"]));
});

describe("Canton Index feed with no usable observations", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); vi.doUnmock("@supabase/supabase-js"); });
  it("reports the index as unavailable", async () => {
    vi.stubEnv("SUPABASE_URL", "http://db.test"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k");
    vi.doMock("@supabase/supabase-js", () => ({ createClient: () => ({ from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: [bad("2025-01-06"), bad("2025-01-07")], error: null }) }) }) }) }) }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    const { cantonIndex } = await import("@/research/canton-index.server");
    await expect(cantonIndex("http://site.test")).rejects.toThrow("No market observations available");
  });
});
