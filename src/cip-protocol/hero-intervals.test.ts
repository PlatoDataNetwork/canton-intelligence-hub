import { describe, expect, it } from "vitest";
import { INTERVALS, bucketPoints } from "./hero-intervals";

const T = Date.parse("2026-11-19T10:00:00+00:00");
const at = (sec: number, v: number) => ({ t: T + sec * 1000, v });

describe("chart interval control", () => {
  it("offers exactly 15s, 1 minute, 1 hour and 1 day", () => {
    expect(INTERVALS.map((i) => i.key)).toEqual(["15s", "1m", "1h", "1d"]);
    expect(INTERVALS.map((i) => i.ms)).toEqual([15_000, 60_000, 3_600_000, 86_400_000]);
  });

  it("keeps a separate point for readings 15 seconds apart", () => {
    const pts = bucketPoints([at(0, 990), at(15, 991), at(30, 992)], 15_000);
    expect(pts).toHaveLength(3);
    expect(pts.map((p) => p.v)).toEqual([990, 991, 992]);
  });

  it("collapses readings in the same minute to its last reading", () => {
    const pts = bucketPoints([at(5, 990), at(40, 991), at(70, 992)], 60_000);
    expect(pts).toHaveLength(2);
    expect(pts.map((p) => p.v)).toEqual([991, 992]);
    expect(pts.map((p) => p.t)).toEqual([T, T + 60_000]);
  });

  it("collapses half an hour of readings into one hourly point", () => {
    const pts = bucketPoints([at(0, 990), at(1800, 985)], 3_600_000);
    expect(pts).toHaveLength(1);
    expect(pts.map((p) => p.v)).toEqual([985]);
  });

  it("keeps one point per UTC day", () => {
    const pts = bucketPoints([at(0, 1000), at(86_400, 985)], 86_400_000);
    expect(pts).toHaveLength(2);
    expect(pts.map((p) => p.v)).toEqual([1000, 985]);
  });

  it("takes the later reading even when ticks arrive out of order", () => {
    const pts = bucketPoints([at(40, 991), at(5, 990)], 60_000);
    expect(pts).toHaveLength(1);
    expect(pts.map((p) => p.v)).toEqual([991]);
  });

  it("drops non-numeric readings instead of drawing them", () => {
    const pts = bucketPoints([at(0, 990), at(15, NaN)], 15_000);
    expect(pts.map((p) => p.v)).toEqual([990]);
  });
});
