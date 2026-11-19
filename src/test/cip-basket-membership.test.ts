import { describe, expect, it } from "vitest";
import { CANDIDATES } from "../research/cip-candidates";
import {
  CC_ID,
  eligibility,
  registryIdsOf,
  smallCapIdsOf,
  targetWeights,
  type Candidate,
  type Market,
} from "../research/cip-math";

/** Every non-stable candidate is given a quote that clears the published screen. */
function priceable(c: Candidate): Market {
  return { id: c.id, current_price: 1, market_cap: 1_000_000_000, total_volume: 1_000_000, price_change_percentage_24h: 0 };
}

const markets = Object.fromEntries(CANDIDATES.map(c => [c.id, priceable(c)]));
const eligible = CANDIDATES.filter(c => eligibility(c, markets[c.id]) === null);
const ids = eligible.map(c => c.id);
const weights = targetWeights(ids, registryIdsOf(CANDIDATES), smallCapIdsOf(CANDIDATES));

describe("CIPX basket membership", () => {
  it("never carries The Graph (GRT), whose Registry handle belongs to GR Digital Corp.", () => {
    expect(CANDIDATES.some(c => c.symbol === "GRT" || c.id === "the-graph")).toBe(false);
    expect(CANDIDATES.some(c => /the graph/i.test(c.name))).toBe(false);
  });

  it("holds 34 assessed candidates", () => {
    expect(CANDIDATES).toHaveLength(34);
  });

  it("names exactly the five small-cap sleeve assets", () => {
    expect(smallCapIdsOf(CANDIDATES).sort()).toEqual(
      ["hackenai", "houdini-swap", "node-2", "rize", "thetanuts-finance"],
    );
  });

  it("Canton Coin takes 50% of net asset value", () => {
    expect(weights[CC_ID]).toBeCloseTo(0.5);
  });

  it("the named small-cap sleeve shares a fixed 5%", () => {
    const sleeve = smallCapIdsOf(CANDIDATES).map(id => weights[id] ?? 0);
    for (const w of sleeve) expect(w).toBeCloseTo(0.01);
    expect(sleeve.reduce((s, w) => s + w, 0)).toBeCloseTo(0.05);
  });

  it("40% is shared equally across the other criteria-met constituents", () => {
    const small = new Set(smallCapIdsOf(CANDIDATES));
    const others = ids.filter(id => id !== CC_ID && !small.has(id));
    expect(others).toHaveLength(26);
    for (const id of others) expect(weights[id]).toBeGreaterThanOrEqual(0.4 / 26 - 1e-12);
    const withoutRegistry = others.filter(id => !registryIdsOf(CANDIDATES).includes(id));
    for (const id of withoutRegistry) expect(weights[id]).toBeCloseTo(0.4 / 26);
  });

  it("the 5% Registry sleeve is shared only by Registry-profiled constituents", () => {
    const small = new Set(smallCapIdsOf(CANDIDATES));
    const registry = registryIdsOf(CANDIDATES).filter(id => ids.includes(id) && !small.has(id));
    expect(registry).toHaveLength(25);
    for (const id of registry) expect(weights[id]).toBeCloseTo(0.4 / 26 + 0.05 / 25);
  });

  it("weights sum to 100%", () => {
    expect(Object.values(weights).reduce((s, w) => s + w, 0)).toBeCloseTo(1);
  });
});
