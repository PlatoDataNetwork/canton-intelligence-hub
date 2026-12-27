import { describe, expect, it } from "vitest";
import { matchesPreset, overlayPicks, OVERLAY_PRESETS, PRESET_COPY, type OverlayAsset } from "./overlay-picks";

const A: OverlayAsset[] = [
  { symbol: "CC", chg: 4, weight: 0.5 },
  { symbol: "LINK", chg: -22, weight: 0.02 },
  { symbol: "ZRO", chg: 11, weight: 0.03 },
  { symbol: "PYTH", chg: -3, weight: 0.01 },
  { symbol: "RED", chg: null, weight: 0.02 },
];

describe("constituent overlay picks", () => {
  it("picks the furthest travelled, up or down, for the default preset", () => {
    expect(overlayPicks(A, "movers", 3)).toEqual(["LINK", "ZRO", "CC"]);
  });
  it("leaves out a constituent with no change figure rather than treating it as flat", () => {
    expect(overlayPicks(A, "movers")).not.toContain("RED");
    expect(overlayPicks(A, "gainers")).not.toContain("RED");
  });
  it("splits gainers and losers by direction, each ordered by size of the move", () => {
    expect(overlayPicks(A, "gainers")).toEqual(["ZRO", "CC"]);
    expect(overlayPicks(A, "losers")).toEqual(["LINK", "PYTH"]);
  });
  it("ranks the heaviest by live weight", () => {
    expect(overlayPicks(A, "leaders", 2)).toEqual(["CC", "ZRO"]);
  });
  it("returns every symbol for 'all', ignoring the limit", () => {
    expect(overlayPicks(A, "all", 2)).toEqual(["CC", "LINK", "PYTH", "RED", "ZRO"]);
  });
  it("is deterministic: feed order never changes the result", () => {
    const shuffled = [A[3]!, A[1]!, A[4]!, A[0]!, A[2]!];
    for (const p of OVERLAY_PRESETS) expect(overlayPicks(shuffled, p)).toEqual(overlayPicks(A, p));
  });
  it("breaks ties on symbol, so equal moves do not depend on feed order", () => {
    const tied: OverlayAsset[] = [{ symbol: "B", chg: 5 }, { symbol: "A", chg: -5 }];
    expect(overlayPicks(tied, "movers", 1)).toEqual(["A"]);
  });
  it("recognises its own output, and a hand-picked set as no preset", () => {
    expect(matchesPreset(overlayPicks(A, "losers"), A, "losers")).toBe(true);
    expect(matchesPreset(["CC"], A, "losers")).toBe(false);
  });
  it("gives every preset a label and a reason to show the reader", () => {
    for (const p of OVERLAY_PRESETS) {
      expect(PRESET_COPY[p]?.[0]).toBeTruthy();
      expect(PRESET_COPY[p]?.[1].length).toBeGreaterThan(20);
    }
  });
  it("survives an empty feed", () => {
    for (const p of OVERLAY_PRESETS) expect(overlayPicks([], p)).toEqual([]);
  });
});
