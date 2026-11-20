import { describe, expect, it } from "vitest";
import { analyse } from "./compare-math";
const C = [
  { id: "canton-network", pid: null, name: "CC", symbol: "CC", native: true },
  { id: "bitsafe-bridged-wrapped-bitcoin-canton", pid: null, name: "CBTC", symbol: "CBTC", native: true },
  { id: "chainlink", pid: null, name: "LINK", symbol: "LINK" },
  { id: "ripple", pid: null, name: "XRP", symbol: "XRP" },
];
const m = (id: string, p: number) => ({ id, current_price: p, market_cap: 1e9, total_volume: 1e7, price_change_percentage_24h: 0 });
const snaps = [{ day: "2026-11-19", captured_at: "", markets: [m("canton-network", 1), m("bitsafe-bridged-wrapped-bitcoin-canton", 1), m("chainlink", 1), m("ripple", 1)] }];
describe("index analysis", () => {
  it("holds every eligible candidate in one basket, Canton Coin at 50%", () => {
    const r = analyse(snaps, C, {});
    expect(r.rows.map((x) => x.symbol).sort()).toEqual(["CBTC", "CC", "LINK", "XRP"]);
    expect(r.rows.find((x) => x.symbol === "CC")!.weight).toBeCloseTo(0.5);
    expect(r.rows.find((x) => x.symbol === "LINK")!.weight).toBeCloseTo(0.5 / 3);
    expect(r.rows.reduce((s, x) => s + x.weight, 0)).toBeCloseTo(1);
  });
  it("marks the basket at live quotes when every holding is priced", () => {
    const r = analyse(snaps, C, { "canton-network": m("canton-network", 1.1) });
    expect(r.level).toBeCloseTo(1050);
  });
});
