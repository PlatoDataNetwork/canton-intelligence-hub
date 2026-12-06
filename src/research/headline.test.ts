import { describe, expect, it } from "vitest";
import { isOwnHeadline } from "./rewrite.server";

describe("own headlines", () => {
  it("rejects the source headline", () => expect(isOwnHeadline("BitGo Adds Canton Coin Custody", "BitGo Adds Canton Coin Custody")).toBe(false));
  it("rejects the source headline with a publisher suffix", () => expect(isOwnHeadline("Canton Network Targets $300M Raise at $2B Valuation", "Canton Network Targets $300M Raise at $2B Valuation - CoinMarketCap")).toBe(false));
  it("accepts a reworded headline", () => expect(isOwnHeadline("Canton Coin custody now offered by BitGo as a US qualified custodian", "BitGo Adds Canton Coin Custody as First US Qualified Provider")).toBe(true));
});
