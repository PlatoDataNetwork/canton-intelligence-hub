import { describe, it, expect } from "vitest";
import { sma, ema, rsi, bollinger, maxDrawdown, toCandles, macd } from "./indicators";

describe("asset indicators", () => {
  it("SMA averages the trailing window", () => { expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]); });
  it("EMA seeds with the SMA then smooths", () => { const e = ema([2, 4, 6, 8], 3); expect(e[2]).toBe(4); expect(e[3]).toBe(6); });
  it("RSI is 100 when prices only rise", () => { expect(rsi(Array.from({ length: 20 }, (_, i) => i + 1))[19]).toBe(100); });
  it("Bollinger bands collapse on a flat series", () => { expect(bollinger(Array(20).fill(5))[19]).toEqual({ mid: 5, upper: 5, lower: 5 }); });
  it("max drawdown measures peak to trough", () => { expect(maxDrawdown([100, 120, 60, 90])).toBeCloseTo(-50); });
  it("MACD is zero on a flat series", () => { expect(macd(Array(40).fill(3))[39]).toEqual({ macd: 0, signal: 0, hist: 0 }); });
  it("buckets close-only prices into candles", () => {
    expect(toCandles([[0, 1], [10, 3], [20, 2], [100, 5]], 100)).toEqual([{ t: 0, o: 1, h: 3, l: 1, c: 2 }, { t: 100, o: 2, h: 5, l: 5, c: 5 }]);
  });
});
