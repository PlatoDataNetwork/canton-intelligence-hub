import { describe, expect, it } from "vitest";
import { analyse, pureCandidates } from "./compare-math";
const C = [
  { id: "canton-network", pid: null, name: "CC", symbol: "CC", native: true },
  { id: "bitsafe-bridged-wrapped-bitcoin-canton", pid: null, name: "CBTC", symbol: "CBTC", native: true },
  { id: "chainlink", pid: null, name: "LINK", symbol: "LINK" },
  { id: "ripple", pid: null, name: "XRP", symbol: "XRP" },
];
const m = (id: string, p: number) => ({ id, current_price: p, market_cap: 1e9, total_volume: 1e7, price_change_percentage_24h: 0 });
const snaps = [{ day: "2026-11-19", captured_at: "", markets: [m("canton-network", 1), m("bitsafe-bridged-wrapped-bitcoin-canton", 1), m("chainlink", 1), m("ripple", 1)] }];
describe("index variants", () => {
  it("Pure Play holds the original core basket (no large-cap additions), CC at 50%", () => {
    const r = analyse(snaps, pureCandidates(C), {});
    expect(r.rows.map((x) => x.symbol).sort()).toEqual(["CBTC", "CC", "LINK"]);
    expect(r.rows.find((x) => x.symbol === "LINK")!.weight).toBeCloseTo(0.25);
    expect(r.rows.find((x) => x.symbol === "CC")!.weight).toBeCloseTo(0.5);
  });
  it("Extended Play splits the other 50% equally across all eligible tokens", () => {
    const r = analyse(snaps, C, {});
    expect(r.rows.find((x) => x.symbol === "LINK")!.weight).toBeCloseTo(0.5 / 3);
  });
});
