import { describe, expect, it } from "vitest";
import { ANALYTICS_FIX_ID, isCurrentAnalyticsHealth } from "./analytics-health";

describe("live Analytics deployment health", () => {
  it("accepts only the current fix with an active, dated data read", () => {
    expect(isCurrentAnalyticsHealth({
      service: "canton-analytics",
      fix: ANALYTICS_FIX_ID,
      active: true,
      dataFetchedAt: "2026-11-29T11:25:00.000Z",
    })).toBe(true);
  });

  it("rejects the old live deployment even when it returns HTTP 200 HTML", async () => {
    const response = new Response("<html>old deployment</html>", { status: 200 });
    const payload = await response.text();
    expect(() => JSON.parse(payload)).toThrow();
    expect(isCurrentAnalyticsHealth({ service: "canton-analytics", active: true })).toBe(false);
  });

  it("does not report an inactive or undated connection as healthy", () => {
    expect(isCurrentAnalyticsHealth({ service: "canton-analytics", fix: ANALYTICS_FIX_ID, active: false, dataFetchedAt: null })).toBe(false);
    expect(isCurrentAnalyticsHealth({ service: "canton-analytics", fix: ANALYTICS_FIX_ID, active: true, dataFetchedAt: "not-a-date" })).toBe(false);
  });
});
