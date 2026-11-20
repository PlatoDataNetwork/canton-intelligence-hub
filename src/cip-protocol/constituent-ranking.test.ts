import { describe, expect, it } from "vitest";
import { constituentPrice, constituentRanks } from "./constituent-ranking";

describe("CIPX market-cap ranking", () => {
  it("ranks all held members highest market cap first, regardless of portfolio membership", () => {
    const ranks = constituentRanks([{ id: "cc", marketCap: 3e9, target: .5 }, { id: "link", marketCap: 7e9, target: .02 }, { id: "small", marketCap: 1e6, units: 1 }, { id: "excluded", marketCap: 9e9, target: 0 }]);
    expect([...ranks.entries()]).toEqual([["link", 1], ["cc", 2], ["small", 3]]);
  });
  it("leaves unavailable caps unranked and resolves equal caps by ID", () => {
    expect([...constituentRanks([{ id: "b", target: 1, marketCap: 100 }, { id: "a", target: 1, marketCap: 100 }, { id: "missing", target: 1 }, { id: "zero", target: 1, marketCap: 0 }])]).toEqual([["a", 1], ["b", 2]]);
  });
});
it("limits constituent live-run prices to three decimals", () => {
  expect(constituentPrice(0.0804567)).toBe("$0.080");
  expect(constituentPrice(1234.56789)).toBe("$1,234.568");
  expect(constituentPrice(null)).toBe("—");
});