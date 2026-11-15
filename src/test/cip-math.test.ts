import { describe, expect, it } from "vitest";
import { buildProtocol, targetWeights, eligibility, tokenNav, type Candidate, type Market } from "../research/cip-math";
const candidates: Candidate[] = [{ id: "canton-network", name: "CC", symbol: "CC", pid: null, native: true }, { id: "a", name: "A", symbol: "A", pid: null }, { id: "b", name: "B", symbol: "B", pid: null }];
const external: Candidate = { id: "a", name: "A", symbol: "A", pid: null };
const market = (id: string, price: number): Market => ({ id, current_price: price, total_volume: 200000, market_cap: 2000000, price_change_percentage_24h: 0 });
describe("Canton Index Protocol", () => {
  it("targets 50% CC and divides 50% equally among the other constituents", () => {
    expect(targetWeights(["canton-network", "a", "b"])).toEqual({ "canton-network": .5, a: .25, b: .25 });
  });
  it("rebalances every day, preserves value on reset, and compounds daily returns", () => {
    const result = buildProtocol([1, 2, 3].map(day => ({ day: `2026-11-0${day}`, captured_at: "", markets: [market("canton-network", 2 ** (day - 1)), market("a", 1), market("b", 1)] })), candidates);
    expect(result.rebalances).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(result.series.map(x => x.v)).toEqual([1000, 1500, 2250]);
    expect((result.units["canton-network"] ?? 0) * 4).toBe(2250 * .5);
  });
  it("excludes stablecoins", () => { expect(eligibility({ ...external, stable: true }, market("a", 1))).not.toBeNull(); });
  it("fully allocates the basket with target weights summing to one", () => {
    const weights = targetWeights(["canton-network", "a", "b"]);
    expect(Object.values(weights).reduce((sum, w) => sum + w, 0)).toBe(1);
  });
  it("redistributes current value without creating returns when membership changes", () => {
    const result = buildProtocol([
      { day: "2026-11-01", captured_at: "", markets: [market("canton-network", 2), market("a", 4)] },
      { day: "2026-11-02", captured_at: "", markets: [market("canton-network", 2), market("a", 4), market("b", 3)] },
    ], candidates);
    expect(result.series.map(x => x.v)).toEqual([1000, 1000]);
    expect(result.units["canton-network"]).toBe(250);
    expect(result.units["a"]).toBe(62.5);
    expect(result.units["b"]).toBeCloseTo(250 / 3);
    const markedValue = Object.entries(result.units).reduce((sum, [id, q]) => sum + q * (result.lastMarkets[id]?.current_price ?? 0), 0);
    expect(markedValue).toBeCloseTo(1000);
  });
  it("allows investment losses while remaining self-financing", () => {
    const result = buildProtocol([
      { day: "2026-11-01", captured_at: "", markets: [market("canton-network", 2), market("a", 4)] },
      { day: "2026-11-02", captured_at: "", markets: [market("canton-network", 1), market("a", 4)] },
    ], candidates);
    expect(result.series.map(x => x.v)).toEqual([1000, 750]);
    expect(result.units["canton-network"]).toBe(375);
    expect(result.units["a"]).toBe(93.75);
  });
  it("requires at least $100,000 daily volume", () => {
    expect(eligibility(external, { ...market("a", 1), total_volume: 99999 })).not.toBeNull();
    expect(eligibility(external, { ...market("a", 1), total_volume: 100000 })).toBeNull();
  });
  it("requires $1 million market cap for non-native tokens", () => {
    expect(eligibility(external, { ...market("a", 1), market_cap: 999999 })).not.toBeNull();
    expect(eligibility(external, { ...market("a", 1), market_cap: 1000000 })).toBeNull();
  });
  it("retains the prior basket rather than valuing missing held assets at zero", () => {
    const result = buildProtocol([{ day: "2026-11-01", captured_at: "", markets: candidates.map(c => market(c.id, 1)) }, { day: "2026-11-02", captured_at: "", markets: [market("canton-network", 2), market("a", 1)] }], candidates);
    expect(result.series).toEqual([{ d: "2026-11-01", v: 1000 }]);
    expect(result.skipped).toEqual(["2026-11-02"]);
  });
  it("computes token NAV net of liabilities and never invents supply", () => {
    expect(tokenNav(1000000, 10000, 100000)).toBe(9.9);
    expect(tokenNav(1000000, 0, 0)).toBeNull();
  });
});