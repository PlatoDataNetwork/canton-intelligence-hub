import { describe, expect, it } from "vitest";
import { GENESIS_LIMIT, GENESIS_PRICE_LABEL, genesisRemaining, genesisSoldOut } from "@/research/genesis";

describe("Genesis Lifetime Access", () => {
  it("costs $29.95", () => expect(GENESIS_PRICE_LABEL).toBe("$29.95"));
  it("is capped at 1,000 passes", () => {
    expect(GENESIS_LIMIT).toBe(1000);
    expect(genesisRemaining(999)).toBe(1);
    expect(genesisSoldOut(999)).toBe(false);
    expect(genesisSoldOut(1000)).toBe(true);
    expect(genesisRemaining(1200)).toBe(0);
  });
});
