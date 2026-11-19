import { describe, it, expect } from "vitest";
import { allocatePurePlay } from "./compare-math";
const listed = ["canton-network", "a", "b", "c", "d"];
describe("Pure Play 50/40/10 allocation", () => {
  it("gives Canton Coin 50%", () => { expect(allocatePurePlay(listed, new Set(["a"]))[0]!.total).toBe(0.5); });
  it("splits 40% equally among criteria-met tokens", () => { const r = allocatePurePlay(listed, new Set(["a", "b"])); expect(r.find((x) => x.id === "a")!.criteria).toBeCloseTo(0.2); expect(r.find((x) => x.id === "c")!.criteria).toBe(0); });
  it("splits 10% equally across every listed pure play", () => { const r = allocatePurePlay(listed, new Set(["a"])); for (const x of r.slice(1)) expect(x.equal).toBeCloseTo(0.025); });
  it("totals 100%", () => { const r = allocatePurePlay(listed, new Set(["b", "d"])); expect(r.reduce((s, x) => s + x.total, 0)).toBeCloseTo(1); });
});
