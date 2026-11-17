import { describe, it, expect } from "vitest";
import { drawAmount } from "./voucher.functions";
describe("CIPX voucher amount", () => {
  it("never goes below $5", () => expect(drawAmount(0)).toBe(5));
  it("never exceeds $500", () => expect(drawAmount(0.999999)).toBe(500));
  it("stays in $5 steps", () => { for (let r = 0; r < 1; r += 0.013) expect(drawAmount(r) % 5).toBe(0); });
});
