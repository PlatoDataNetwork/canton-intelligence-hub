import { describe, expect, it } from "vitest";

import { gridValues, niceStep } from "@/dash/lib";

// The price chart draws a gridline every `step` across the y-range. Before 1.3.3 the step was a fixed
// ladder that stopped at 0.5, so a wide range drew dozens of overlapping labels: MVIS's two-year series
// spans a 1-for-15 reverse split, about $1 to $30, which gave 61 gridlines three pixels apart.
const lines = (range: number) => Math.floor(range / niceStep(range)) + 1;

describe("price-axis gridline step", () => {
  it("keeps the gridline count readable at every range a dashboard can have", () => {
    // Real spans measured from the four live dashboards, plus a sub-penny and a large-cap case.
    for (const range of [0.05, 0.3, 0.8, 1.5, 3.55, 6.4, 8.78, 30.51, 120, 900]) {
      const n = lines(range);
      expect(n, `${range} gave ${n} gridlines (step ${niceStep(range)})`).toBeGreaterThanOrEqual(3);
      expect(n, `${range} gave ${n} gridlines (step ${niceStep(range)})`).toBeLessThanOrEqual(12);
    }
  });

  it("leaves COPR, the design authority, on its current 0.5 step", () => {
    expect(niceStep(3.55)).toBeCloseTo(0.5, 10);
  });

  it("only ever returns a 1, 2 or 5 times a power of ten", () => {
    for (let i = 0; i < 400; i++) {
      const step = niceStep(0.01 + i * 2.5);
      const mant = step / 10 ** Math.round(Math.log10(step / 5) + Math.log10(5));
      expect([1, 2, 5]).toContain(Math.round(mant));
    }
  });

  it("survives a degenerate range", () => {
    for (const bad of [0, -1, NaN, Infinity]) expect(niceStep(bad)).toBeGreaterThan(0);
  });
});

// On a log axis an even price step is wrong: it bunches the high lines together and leaves the low decade
// bare. MVIS on Log/2-year drew $5, $10, $15, $20, $25 across the top third and nothing in the $1-$2 band
// the stock has traded in since its 1-for-15 reverse split.
describe("log-axis gridlines", () => {
  it("places round values per decade, so every decade in view gets a line", () => {
    // 1 / 2 / 5 per decade, plus 3 and 7 when they fit eight lines (1.4.0).
    const g = gridValues(0.87, 29.4, true);
    expect(g).toEqual([1, 2, 3, 5, 7, 10, 20]);
    expect(gridValues(0.5, 400, true)).toEqual([0.5, 1, 2, 5, 10, 20, 50, 100, 200]); // too wide: 1 / 2 / 5
  });

  it("covers the band the price actually sits in", () => {
    // MVIS closed at $1.13. An axis with no gridline under $5 cannot be read against that.
    const g = gridValues(0.87, 29.4, true);
    expect(g.filter((v) => v <= 2).length).toBeGreaterThanOrEqual(2);
  });

  it("gives a sub-dollar series its own decade", () => {
    // QUCY and INVZ territory: nothing useful if the lowest line is $2.
    expect(gridValues(0.09, 1.4, true)).toEqual([0.1, 0.2, 0.3, 0.5, 0.7, 1]);
  });

  it("keeps even steps when the range sits inside one decade", () => {
    // COPR's log range is $2.09-$5.47. Strict 1/2/5 per decade would leave it a single line at $5.
    const g = gridValues(2.09, 5.47, true);
    expect(g.length).toBeGreaterThanOrEqual(5);
    expect(g).toEqual([2.5, 3, 3.5, 4, 4.5, 5]);
  });

  it("never returns fewer than three lines on a log axis with room for them", () => {
    for (const [lo, hi] of [
      [2.09, 5.47],
      [0.3, 8.5],
      [0.21, 6.59],
      [0.87, 29.4],
      [3, 35],
    ]) {
      expect(gridValues(lo!, hi!, true).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("stays inside the range and strictly ascending, at every scale", () => {
    for (const [lo, hi] of [
      [0.87, 29.4],
      [0.09, 1.4],
      [1.9, 5.5],
      [0.004, 0.06],
      [12, 900],
    ]) {
      const g = gridValues(lo!, hi!, true);
      expect(g.length).toBeGreaterThanOrEqual(2);
      expect(g.length).toBeLessThanOrEqual(14);
      for (const v of g) {
        expect(v).toBeGreaterThanOrEqual(lo!);
        expect(v).toBeLessThanOrEqual(hi!);
      }
      expect([...g].sort((a, b) => a - b)).toEqual(g);
    }
  });

  it("still uses even steps on a linear axis", () => {
    expect(gridValues(1.9, 5.5, false)).toEqual([2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5]);
  });

  it("survives a degenerate log range", () => {
    for (const [lo, hi] of [
      [0, 0],
      [-5, -1],
      [1, 1],
    ]) {
      const g = gridValues(lo!, hi!, true);
      expect(Array.isArray(g)).toBe(true);
      expect(g.every((v) => Number.isFinite(v))).toBe(true);
    }
  });
});

// Just past one decade, 1 / 2 / 5 alone gave three lines where the even step gave about eight (SNES at
// 11.4x). 1.4.0 adds 3 and 7 whenever the result fits eight lines. Swept with lo fixed and hi moving, so
// hi - lo grows with the ratio: a sweep at fixed ratio over many lo values would charge the even step's
// own lo-dependent spread to this branch.
describe("log-axis gridlines just past one decade", () => {
  const LOS = [0.09, 0.21, 0.58, 0.92, 2.1, 5, 12];
  const RATIOS = [10.1, 11.4, 13, 15, 20, 25, 32, 45, 60, 99];
  const decades = (v: number[]) => v.slice(1).map((x, i) => Math.log10(x / v[i]!));

  it("gives at least five lines from 10x up, where 1 / 2 / 5 alone gave three", () => {
    for (const lo of LOS) {
      const n = gridValues(lo, lo * 10.1, true).length;
      expect(n, `lo ${lo} at 10.1x`).toBeGreaterThanOrEqual(5);
    }
    expect(gridValues(0.579, 6.59, true)).toEqual([0.7, 1, 2, 3, 5]); // SNES, was $1, $2, $5
  });

  it("keeps between five and eight lines, each label at least 18 of the chart's 220 units apart", () => {
    for (const lo of LOS)
      for (const r of RATIOS) {
        const g = gridValues(lo, lo * r, true);
        expect(g.length, `lo ${lo} at ${r}x: ${g.join(", ")}`).toBeGreaterThanOrEqual(5);
        expect(g.length, `lo ${lo} at ${r}x: ${g.join(", ")}`).toBeLessThanOrEqual(8);
        const minGap = Math.min(...decades(g)) / Math.log10(r);
        expect(minGap * 220, `lo ${lo} at ${r}x: ${g.join(", ")}`).toBeGreaterThanOrEqual(18);
      }
  });

  it("prints clean values (no 0.7000000000000001)", () => {
    for (const lo of LOS)
      for (const r of RATIOS)
        for (const v of gridValues(lo, lo * r, true))
          expect(String(v).length, String(v)).toBeLessThanOrEqual(6);
  });

  it("leaves COPR, inside one decade, exactly as before", () => {
    expect(gridValues(1.987, 5.47, true)).toEqual(gridValues(1.987, 5.47, false));
  });
});
