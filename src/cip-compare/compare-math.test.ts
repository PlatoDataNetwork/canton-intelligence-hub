import { describe, expect, it } from "vitest";
import { analyse, pureCandidates } from "./compare-math";
const C = [
  { id: "canton-network", pid: null, name: "CC", symbol: "CC", native: true },
  { id: "cbtc", pid: null, name: "CBTC", symbol: "CBTC", native: true },
  { id: "link", pid: null, name: "LINK", symbol: "LINK" },
  { id: "link2", pid: null, name: "X", symbol: "X" },
];
const m = (id: string, p: number) => ({ id, current_price: p, market_cap: 1e9, total_volume: 1e7, price_change_percentage_24h: 0 });
const snaps = [{ day: "2026-11-19", captured_at: "", markets: [m("canton-network", 1), m("cbtc", 1), m("link", 1), m("link2", 1)] }];
describe("index variants", () => {
  it("Pure Play holds only Canton-built tokens, CC at 50%", () => {
    const r = analyse(snaps, pureCandidates(C), {});
    expect(r.rows.map((x) => x.symbol).sort()).toEqual(["CBTC", "CC"]);
    expect(r.rows.find((x) => x.symbol === "CC")!.weight).toBeCloseTo(0.5);
  });
  it("Extended Play splits the other 50% equally across all eligible tokens", () => {
    const r = analyse(snaps, C, {});
    expect(r.rows.find((x) => x.symbol === "LINK")!.weight).toBeCloseTo(0.5 / 3);
  });
});
