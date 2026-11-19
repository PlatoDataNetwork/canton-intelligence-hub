import { describe, it, expect } from "vitest";
import { deploy, mark } from "./portfolio-math";
const q = [{ id: "canton-network", symbol: "CC", target: 0.5, price: 0.1 }, { id: "a", symbol: "A", target: 0.25, price: 2 }, { id: "b", symbol: "B", target: 0.25, price: 5 }, { id: "x", symbol: "X", target: 0, price: 1 }];
describe("CIP $1M live portfolio", () => {
  it("puts $500k in Canton Coin and splits the rest equally", () => {
    const h = deploy(1_000_000, q);
    expect(h.find((x) => x.symbol === "CC")!.units).toBe(5_000_000);
    expect(h.find((x) => x.symbol === "A")!.units).toBe(125_000);
    expect(h.some((x) => x.symbol === "X")).toBe(false);
  });
  it("starts at exactly $1M and marks units at live prices", () => {
    const h = deploy(1_000_000, q);
    expect(mark(h, {}).value).toBeCloseTo(1_000_000);
    expect(mark(h, { "canton-network": 0.2 }).value).toBeCloseTo(1_500_000);
  });
});
