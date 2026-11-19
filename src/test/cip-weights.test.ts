import { describe, it, expect } from "vitest";
import { targetWeights } from "../research/cip-math";
describe("CIPX 50/40/10 weights", () => {
  const w = targetWeights(["canton-network", "a", "b", "c", "d"], ["a", "b"]);
  it("Canton Coin is 50%", () => expect(w["canton-network"]).toBeCloseTo(0.5));
  it("40% is shared equally by all criteria-met constituents", () => expect(w["c"]).toBeCloseTo(0.1));
  it("10% extra is shared by Registry companies only", () => expect(w["a"]).toBeCloseTo(0.15));
  it("weights sum to 100%", () => expect(Object.values(w).reduce((s, x) => s + x, 0)).toBeCloseTo(1));
});
