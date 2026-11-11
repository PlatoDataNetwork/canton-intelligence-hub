import { describe, expect, it } from "vitest";

import { spread } from "@/dash/lib";

type Bar = [string, number, number, number, number, number];
const day = (i: number) => `2026-09-${String(i + 1).padStart(2, "0")}`;

// A figure that is not a measurement must not be shown as one: a close-only series has no high/low range,
// and Corwin–Schultz over it returns 0, which the page would print as a measured "0.00%" spread.
describe("Corwin–Schultz spread", () => {
  it("is null for a close-only series (high = low = close)", () => {
    const bars: Bar[] = Array.from({ length: 21 }, (_, i) => {
      const c = 1 + i / 100;
      return [day(i), c, c, c, c, 1e5];
    });
    expect(spread(bars)).toBeNull();
  });

  it("measures a series with real highs and lows", () => {
    const bars: Bar[] = Array.from({ length: 21 }, (_, i) => {
      const c = 1 + (i % 3) / 100;
      return [day(i), c, c * 1.03, c * 0.98, c, 1e5];
    });
    const s = spread(bars);
    expect(s).not.toBeNull();
    expect(s!).toBeGreaterThan(0);
  });

  it("uses the ranged days of a mixed series", () => {
    const bars: Bar[] = Array.from({ length: 21 }, (_, i) => {
      const c = 1;
      return i < 10 ? [day(i), c, c, c, c, 1e5] : [day(i), c, c * 1.04, c * 0.97, c, 1e5];
    });
    expect(spread(bars)).not.toBeNull();
  });
});
