import { afterEach, describe, expect, it, vi } from "vitest";
import { recordMarketMetrics } from "./market-monitor.server";
vi.mock("@/lib/server/background", () => ({ runInBackground: (task: () => Promise<unknown>) => task() }));

afterEach(() => vi.restoreAllMocks());
describe("fail-open, request-owned monitoring", () => {
  it("awaits its own write and logs returned deduplicated alerts", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    let resolve: ((value: []) => void) | undefined;
    let finished = false;
    const work = recordMarketMetrics([{ metric: "index_refresh_failure", reason: "provider_error", value: 20 }], () => new Promise<[]>(done => { resolve = done; })).then(() => { finished = true; });
    await Promise.resolve(); expect(finished).toBe(false);
    if (!resolve) throw new Error("Write did not start");
    resolve([]); await work; expect(finished).toBe(true);
    await recordMarketMetrics([{ metric: "market_asset_rejected", reason: "not_allowed", value: 0 }], async () => [{ rule: "market_asset_rejected", severity: "warning", count: 20, value: 0, at: "2026-11-25T01:30:00Z" }]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('"event":"canton_market_alert"'));
  });
  it("does not throw or log a credential-bearing storage error", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(recordMarketMetrics([{ metric: "index_refresh_attempt", reason: "none", value: 2 }], async () => { throw new Error("private credential"); })).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("canton_market_monitor_write_failed"));
    expect(log.mock.calls.flat().join("")).not.toContain("private credential");
  });
});