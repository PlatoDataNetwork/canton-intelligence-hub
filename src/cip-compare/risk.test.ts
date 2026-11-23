import { describe, it, expect } from "vitest";
import { dailyRisk, changeDirection } from "./risk";
describe("observed CIPX risk", () => {
  it("computes nonannualized Sharpe with zero risk-free assumption", () => {
    const r = dailyRisk([{ d: "2026-11-19", v: 100 }, { d: "2026-11-20", v: 110 }, { d: "2026-11-21", v: 99 }]);
    expect(r.sharpe).toBeCloseTo(0); expect(r.sortino).toBeCloseTo(0); expect(r.observations).toBe(2);
  });
  it("does not bridge missing daily observations", () => {
    expect(dailyRisk([{ d: "2026-11-19", v: 100 }, { d: "2026-11-21", v: 110 }]).sharpe).toBeNull();
  });
  it("classifies a positive 24-hour return as green gain", () => expect(changeDirection(3.31)).toBe("gain"));
  it("classifies a negative 24-hour return as red loss", () => expect(changeDirection(-3.31)).toBe("loss"));
  it("keeps missing and flat changes neutral", () => { expect(changeDirection(null)).toBe("neutral"); expect(changeDirection(0)).toBe("neutral"); });
});