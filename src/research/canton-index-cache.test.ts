import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const archive = vi.hoisted(() => ({ error: null as string | null }));
const monitoring = vi.hoisted(() => ({ record: vi.fn(async (_events: unknown[]) => {}) }));
vi.mock("./market-monitor.server", () => ({ recordMarketMetrics: monitoring.record }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: [], error: archive.error }) }) }) }) }),
}));

const quotes = [
  { id: "canton-network", current_price: 1, market_cap: 2_000_000, total_volume: 200_000, price_change_percentage_24h: 1 },
  { id: "chainlink", current_price: 10, market_cap: 2_000_000, total_volume: 200_000, price_change_percentage_24h: 1 },
];

describe("request-owned Canton Index refresh", () => {
  beforeEach(() => {
    vi.resetModules();
    archive.error = null;
    monitoring.record.mockClear();
    vi.stubEnv("SUPABASE_URL", "https://example.com");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("each cold request owns its price fetch instead of awaiting another visitor's promise", async () => {
    const completions: ((response: Response) => void)[] = [];
    vi.stubGlobal("fetch", vi.fn((url: string) => url.includes("/derivatives")
      ? Promise.resolve(Response.json([]))
      : new Promise<Response>(resolve => completions.push(resolve))));
    const { cantonIndex } = await import("./canton-index.server");
    const first = cantonIndex("https://example.com");
    const second = cantonIndex("https://example.com");
    expect(completions).toHaveLength(2);
    const completeSecond = completions[1];
    if (!completeSecond) throw new Error("Second request did not start its own fetch");
    completeSecond(Response.json(quotes));
    expect((await second).currentLevel).toBe(1000);
    const completeFirst = completions[0];
    if (!completeFirst) throw new Error("First request did not start its own fetch");
    completeFirst(Response.json(quotes));
    expect((await first).currentLevel).toBe(1000);
  });

  it("reuses settled fresh values, awaits stale refreshes, and keeps fallback timestamps unchanged", async () => {
    let now = Date.parse("2026-11-25T00:00:00Z");
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const fetcher = vi.fn(async (url: string) => Response.json(url.includes("/derivatives") ? [] : quotes));
    vi.stubGlobal("fetch", fetcher);
    const { cantonIndex } = await import("./canton-index.server");
    const initial = await cantonIndex("https://example.com");
    expect(await cantonIndex("https://example.com")).toBe(initial);
    expect(fetcher).toHaveBeenCalledTimes(2);
    now += 11_000;
    const updated = await cantonIndex("https://example.com");
    expect(updated).not.toBe(initial);
    expect(fetcher).toHaveBeenCalledTimes(4);
    now += 11_000;
    archive.error = "Archive unavailable";
    expect(await cantonIndex("https://example.com")).toBe(updated);
    expect(fetcher).toHaveBeenCalledTimes(6);
    await expect(cantonIndex("https://example.com", true)).rejects.toThrow("Market archive could not be read");
    now += 300_000;
    await expect(cantonIndex("https://example.com")).rejects.toThrow("Market archive could not be read");
  });

  it("records a failed live refresh and stale retained quotes without changing public pricing flags or timestamps", async () => {
    let now = Date.parse("2026-11-25T00:00:00Z");
    vi.spyOn(Date, "now").mockImplementation(() => now);
    let fail = false;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("/derivatives") ? Response.json([]) : fail ? new Response("Unavailable", { status: 503 }) : Response.json(quotes)));
    const { cantonIndex } = await import("./canton-index.server");
    const initial = await cantonIndex("https://example.com");
    now += 300_000; fail = true;
    const retained = await cantonIndex("https://example.com");
    expect(retained.generated).toBe(initial.generated);
    expect(retained.currentLevel).toBe(initial.currentLevel);
    expect(retained.liveError).toBe(false);
    expect(monitoring.record).toHaveBeenLastCalledWith(expect.arrayContaining([
      expect.objectContaining({ metric: "index_refresh_failure", reason: "provider_error" }),
      { metric: "index_stale_fallback", reason: "last_live", value: 300_000 },
    ]));
  });
});