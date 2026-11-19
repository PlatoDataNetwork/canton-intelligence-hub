import { describe, expect, it } from "vitest";
import { last24Stats, spanLabel } from "./last24";

const NOW = Date.parse("2026-11-19T16:00:00+00:00");
const H = 3_600_000;
const at = (msAgo: number, v: number) => ({ t: NOW - msAgo, v });

describe("last 24 hours summary", () => {
  it("opens on the first reading in the window and closes on the live level", () => {
    const s = last24Stats([at(3 * H, 1000), at(2 * H, 990), at(1 * H, 995)], 985, NOW);
    expect(s).not.toBeNull();
    expect(s!.open).toBe(1000);
    expect(s!.close).toBe(985);
    expect(s!.change).toBeCloseTo(-15, 10);
    expect(s!.changePct).toBeCloseTo(-1.5, 10);
  });

  it("reports the real high and low of the recorded readings", () => {
    const s = last24Stats([at(4 * H, 990), at(3 * H, 1004), at(2 * H, 978), at(1 * H, 991)], 991, NOW);
    expect(s!.high).toBe(1004);
    expect(s!.low).toBe(978);
    expect(s!.points).toBe(4);
  });

  it("ignores readings older than 24 hours", () => {
    const s = last24Stats([at(25 * H, 500), at(2 * H, 990), at(1 * H, 995)], 995, NOW);
    expect(s!.open).toBe(990);
    expect(s!.points).toBe(2);
    expect(s!.spanMs).toBe(H);
  });

  it("waits for two readings instead of inventing a change", () => {
    expect(last24Stats([at(1 * H, 990)], 990, NOW)).toBeNull();
    expect(last24Stats([], null, NOW)).toBeNull();
    expect(last24Stats([at(1 * H, NaN), at(2 * H, 990)], 990, NOW)).toBeNull();
  });

  it("falls back to the newest reading when no live level is available", () => {
    const s = last24Stats([at(2 * H, 990), at(1 * H, 995)], null, NOW);
    expect(s!.close).toBe(995);
    expect(s!.change).toBeCloseTo(5, 10);
  });

  it("names the covered span in hours and minutes", () => {
    expect(spanLabel(4 * 60_000)).toBe("4 min");
    expect(spanLabel(6 * H + 4 * 60_000)).toBe("6h 4m");
    expect(spanLabel(24 * H)).toBe("24h");
  });
});
