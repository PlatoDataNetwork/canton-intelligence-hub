import { describe, expect, it } from "vitest";
import { referenceChartData } from "./reference-chart-data";
const day = 86400000;
describe("reference chart observations", () => {
  it("1 Day shows only the last 24 hours of archived observations", () => {
    expect(referenceChartData({ CC: [[0, 10], [day, 12], [2 * day, 15]] }, ["CC"], "1 Day", false)).toEqual([{ time: day, CC: 12 }, { time: 2 * day, CC: 15 }]);
  });
  it("compares coins at base 100 using only shared exact timestamps", () => {
    expect(referenceChartData({ CC: [[0, 10], [day, 12], [2 * day, 15]], LINK: [[0, 20], [2 * day, 10], [3 * day, 8]] }, ["CC", "LINK"], "All", true)).toEqual([{ time: 0, CC: 100, LINK: 100 }, { time: 2 * day, CC: 150, LINK: 50 }]);
  });
});