import { expect, it } from "vitest";
import { SHORT_BASKET, SHORT_WEIGHTS, SHORT_ALIGNED_DAYS, SHORT_COVERAGE } from "../research/cip-short-data";
it("screens the observed whole basket without dropping assets whose histories are missing", () => {
  expect(SHORT_BASKET).toHaveLength(13);
  expect(SHORT_WEIGHTS["canton-network"]).toBe(.5);
  expect(SHORT_WEIGHTS["crypto-com-chain"]).toBe(.5 / 12);
  expect(SHORT_WEIGHTS["lombard-protocol"]).toBe(.5 / 12);
  expect(SHORT_ALIGNED_DAYS).toBe(0);
  expect(SHORT_COVERAGE.find(c => c.id === "lombard-protocol")?.historyCount).toBe(0);
  expect(SHORT_WEIGHTS["thetanuts-finance"]).toBeUndefined();
});