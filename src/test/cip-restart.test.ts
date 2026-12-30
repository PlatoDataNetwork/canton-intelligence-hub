import { describe, expect, it } from "vitest";
import { CC_ID, buildProtocol, currentRun, type Snapshot } from "@/research/cip-math";
import { restarted, startedOn } from "@/cip-protocol/start-date";

const cs = [{ id: CC_ID, pid: null, name: "Anchor", symbol: "ANC", native: true }, { id: "a", pid: null, name: "A", symbol: "A" }];
const snap = (day: string, anchor: number) => ({ day, captured_at: `${day}T00:00:05Z`, markets: [[CC_ID, anchor], ["a", 1]].map(([id, p]) => ({ id, current_price: p, market_cap: 1e9, total_volume: 1e7, price_change_percentage_24h: 0 })) }) as unknown as Snapshot;
const before = [snap("2026-12-29", 1), snap("2026-12-31", 2)];

describe("restart at 1,000 on 2027-01-01", () => {
  it("keeps the earlier run until the first close of the new one is stored", () => {
    expect(buildProtocol(currentRun(before), cs).series.at(-1)!.v).toBeCloseTo(1500);
  });
  it("then starts at 1,000 and moves from there", () => {
    const s = buildProtocol(currentRun([...before, snap("2027-01-01", 4), snap("2027-01-02", 8)]), cs).series;
    expect(s.map((p) => p.d)).toEqual(["2027-01-01", "2027-01-02"]);
    expect(s[0]!.v).toBe(1000);
    expect(s[1]!.v).toBeCloseTo(1500);
  });
  it("changes the start date shown at 00:00 UTC", () => {
    expect(restarted(Date.parse("2026-12-31T23:59:59Z"))).toBe(false);
    expect(startedOn(Date.parse("2027-01-01T00:00:00Z"))).toBe("1 Jan 2027");
  });
});
