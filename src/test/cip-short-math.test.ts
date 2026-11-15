import { describe, expect, it } from "vitest";
import { scenarioMarks, simulateShort, type ShortAssumptions } from "../research/cip-short-math";
const assets = [{ id: "canton-network", name: "Canton Coin", symbol: "CC", price: 10 }, { id: "a", name: "A", symbol: "A", price: 20 }, { id: "b", name: "B", symbol: "B", price: 5 }];
const base: ShortAssumptions = { notional: 100000, collateral: 50000, borrowApr: 0, feeBps: 0, slippageBps: 0, maintenanceRatio: .25 };
const run = (pct: number, a = base, days = 30) => simulateShort(assets, scenarioMarks(assets, days, pct), a);
describe("CIP fixed whole-basket short", () => {
  it("profits $20,000 when the basket falls 20%", () => { expect(run(-20).points.at(-1)?.netPnl).toBeCloseTo(20000); });
  it("loses $20,000 when the basket rises 20%", () => { expect(run(20).points.at(-1)?.netPnl).toBeCloseTo(-20000); });
  it("restricts $100,000 proceeds without booking profit or doubling equity", () => {
    const r = run(0), entry = r.points[0];
    expect(r.restrictedProceeds).toBe(100000); expect(entry?.collateralCash).toBe(150000);
    expect(entry?.liability).toBe(100000); expect(entry?.openEquity).toBe(50000); expect(entry?.netPnl).toBe(0);
  });
  it("sizes entry at 50% CC and 25% per eligible ecosystem asset", () => {
    expect(run(0).positions.map(x => x.entryExposure)).toEqual([50000, 25000, 25000]);
    expect(run(0).positions.map(x => x.units)).toEqual([5000, 1250, 5000]);
  });
  it("deducts entry/exit fees and slippage plus ACT/365 borrow expenses", () => {
    const r = run(0, { ...base, borrowApr: .1, feeBps: 10, slippageBps: 20 }, 365), end = r.points.at(-1);
    expect(r.entrySlippage).toBe(200); expect(r.entryFee).toBeCloseTo(99.8);
    expect(end?.borrowFees).toBeCloseTo(10000); expect(end?.exitSlippage).toBe(200); expect(end?.exitFee).toBeCloseTo(100.2);
    expect(end?.netPnl).toBeCloseTo(-10600); expect(end?.coverEquity).toBeCloseTo(39400);
  });
  it("holds units fixed instead of daily rebalancing or resetting equity", () => {
    const r = simulateShort(assets, [{ day: 0, prices: { "canton-network": 10, a: 20, b: 5 } }, { day: 1, prices: { "canton-network": 20, a: 20, b: 5 } }, { day: 2, prices: { "canton-network": 10, a: 20, b: 5 } }], base);
    expect(r.points.map(x => x.openEquity)).toEqual([50000, 0, 50000]);
  });
  it("reports inclusive hypothetical E/L threshold breaches without closing", () => {
    const r = run(100, base, 5); // Day 1: E=30k, L=120k, E/L=.25
    expect(r.firstBreach?.day).toBe(1); expect(r.firstBreach?.equityRatio).toBe(.25);
    expect(r.points).toHaveLength(6); expect(r.points.at(-1)?.openEquity).toBe(-50000);
  });
  it("permits losses greater than funded collateral without flooring equity", () => {
    expect(run(200).points.at(-1)?.netPnl).toBe(-200000); expect(run(200).points.at(-1)?.coverEquity).toBe(-150000);
  });
  it("charges borrowing across actual elapsed gaps", () => {
    const r = simulateShort(assets, [{ day: 0, prices: { "canton-network": 10, a: 20, b: 5 } }, { day: 10, prices: { "canton-network": 10, a: 20, b: 5 } }], { ...base, borrowApr: .365 });
    expect(r.points.at(-1)?.borrowFees).toBeCloseTo(1000);
  });
  it("rejects missing prices instead of silently dropping a constituent", () => {
    expect(() => simulateShort(assets, [{ day: 0, prices: { "canton-network": 10, a: 20 } }], base)).toThrow();
  });
  it("rejects duplicate assets and invalid assumptions", () => {
    const duplicate = { id: "canton-network", name: "Canton Coin", symbol: "CC", price: 10 };
    expect(() => simulateShort([...assets, duplicate], scenarioMarks(assets, 30, 0), base)).toThrow();
    expect(() => run(0, { ...base, collateral: -1 })).toThrow(); expect(() => scenarioMarks(assets, 30, -100)).toThrow();
  });
});