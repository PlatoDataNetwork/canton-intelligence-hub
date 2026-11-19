import { describe, expect, it } from "vitest";
import { candles, sma, rsi } from "./ta";
describe("technical analysis", () => {
  it("buckets observed ticks into OHLC candles", () => {
    const c = candles([{ t: 0, v: 10 }, { t: 30, v: 12 }, { t: 50, v: 9 }, { t: 70, v: 11 }], 60);
    expect(c[0]).toEqual({ time: 0, open: 10, high: 12, low: 9, close: 9 });
    expect(c[1]).toMatchObject({ open: 9, close: 11 });
  });
  it("SMA averages the trailing window", () => expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]));
  it("RSI is 100 when prices only rise", () => expect(rsi([1, 2, 3, 4, 5], 3).at(-1)).toBe(100));
});
