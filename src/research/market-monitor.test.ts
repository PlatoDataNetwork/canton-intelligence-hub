import { describe, expect, it } from "vitest";
import { alertSeverity, describeAlert, fallbackEvents, refreshEvents, rejectionEvent, quoteAgeMs } from "./market-monitor";
const now = Date.parse("2026-11-25T01:30:00Z");
const stamp = (age: number) => new Date(now - age).toISOString();

describe("market monitoring rules", () => {
  it("alerts at 3 refresh failures and escalates at 10 in the five-minute window", () => {
    expect(alertSeverity("index_refresh_failure", 2)).toBeNull();
    expect(alertSeverity("index_refresh_failure", 3)).toBe("warning");
    expect(alertSeverity("index_refresh_failure", 10)).toBe("critical");
  });
  it("warns at five minutes of fallback age and escalates at one hour", () => {
    expect(fallbackEvents("last_live", stamp(299_999), now)).toHaveLength(1);
    expect(fallbackEvents("last_live", stamp(300_000), now)[1]?.metric).toBe("index_stale_fallback");
    expect(alertSeverity("index_stale_fallback", 300_000)).toBe("warning");
    expect(alertSeverity("index_stale_fallback", 3_600_000)).toBe("critical");
    expect(fallbackEvents("live", stamp(0), now)).toEqual([]);
  });
  it("does not relabel old, invalid or future timestamps as fresh", () => {
    expect(quoteAgeMs(stamp(600_000), now)).toBe(600_000);
    expect(quoteAgeMs("invalid", now)).toBeNull();
    expect(quoteAgeMs(stamp(-1), now)).toBeNull();
    expect(fallbackEvents("daily_archive", "invalid", now)[1]?.reason).toBe("unknown_age");
    expect(alertSeverity("index_stale_fallback", 0, true)).toBe("warning");
  });
  it("counts provider failure even when last-live prices make the public result usable", () => {
    const metrics = refreshEvents({ providerFailed: true, source: "last_live", generated: stamp(600_000) }, 120, now);
    expect(metrics.map(e => e.metric)).toEqual(["index_refresh_attempt", "index_refresh_failure", "index_fallback_served", "index_stale_fallback"]);
    expect(metrics[1]?.reason).toBe("provider_error");
  });
  it("separates successful refresh, failed build and endpoint failure metrics", () => {
    expect(refreshEvents({ providerFailed: false, source: "live", generated: stamp(0) }, 120, now).map(e => e.metric)).toEqual(["index_refresh_attempt", "index_refresh_success"]);
    expect(refreshEvents(null, 120, now)[1]?.reason).toBe("build_error");
  });
  it("alerts at 20 rejected assets and escalates at 100", () => {
    expect(alertSeverity("market_asset_rejected", 19)).toBeNull();
    expect(alertSeverity("market_asset_rejected", 20)).toBe("warning");
    expect(alertSeverity("market_asset_rejected", 100)).toBe("critical");
  });
  it("classifies rejection without retaining malicious input, ids or query strings", () => {
    expect(rejectionEvent("bitcoin/../../?key=private", "chart")).toEqual({ metric: "market_asset_rejected", reason: "invalid_identifier", value: 0 });
    expect(rejectionEvent("not-listed", "chart").reason).toBe("not_allowed");
    expect(rejectionEvent("not-listed", "injected-kind").reason).toBe("unsupported_kind");
  });
});
describe("describeAlert", () => {
  it("labels each rule with low-cardinality copy", () => {
    expect(describeAlert("index_refresh_failure", 4, 0).title).toBe("Canton Index refresh failing");
    expect(describeAlert("index_refresh_failure", 4, 0).detail).toContain("4 refresh failures");
    expect(describeAlert("index_stale_fallback", 1, 600_000).detail).toBe("Newest fallback prices are 10 minutes old");
    expect(describeAlert("market_asset_rejected", 25, 0).detail).toContain("25 asset requests rejected");
  });
});
