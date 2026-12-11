import { describe, expect, it } from "vitest";
import { trafficWindow, validTrafficDate } from "./traffic-series";

const rows = Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 10, 11 + i)).toISOString().slice(0, 10), sessions: i + 1 }));
describe("Traffic time ranges", () => {
  it.each([7, 14, 30] as const)("selects the inclusive last %i days of the saved period", (days) => {
    const result = trafficWindow(rows, String(days) as "7" | "14" | "30", "", "", "2026-12-10");
    expect(result.rows).toHaveLength(days);
    expect(result.rows.at(-1)?.date).toBe("2026-12-10");
    expect(result.rows[0]?.sessions).toBe(31 - days);
  });
  it("includes both custom boundaries", () => {
    expect(trafficWindow(rows, "custom", "2026-12-08", "2026-12-10", "2026-12-10").rows.map((r) => r.sessions)).toEqual([28, 29, 30]);
  });
  it("rejects reversed dates", () => {
    expect(trafficWindow(rows, "custom", "2026-12-10", "2026-12-08", "2026-12-10").error).toBe("Start date must be on or before end date.");
  });
  it("does not fill missing observations or extend the saved history", () => {
    expect(trafficWindow([rows[0], rows[29]].filter((r) => r !== undefined), "all", "", "", "2026-12-10").rows).toHaveLength(2);
    expect(trafficWindow(rows, "custom", "2027-01-01", "2027-01-07", "2026-12-10").rows).toEqual([]);
  });
  it("rejects impossible dates", () => {
    expect(validTrafficDate("2026-02-30")).toBe(false);
  });
});