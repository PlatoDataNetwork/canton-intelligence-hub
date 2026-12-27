import { describe, expect, it } from "vitest";
import { dailyCloses, overlaySeries, type OverlayHistory } from "./overlay-series";

const day = (d: string, h = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00Z`);
const H: OverlayHistory = {
  generated: "2026-12-06",
  prices: {
    cc: [[day("2026-12-01"), 10], [day("2026-12-02"), 11], [day("2026-12-03"), 12]],
    link: [[day("2026-12-01"), 20], [day("2026-12-02"), 10]],
    thin: [[day("2026-12-02"), 5]],
    bad: [[day("2026-12-01"), 0], [day("2026-12-02"), -3]],
  },
};
const DATES = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];

describe("constituent overlay history", () => {
  it("indexes each constituent to 100 at its own first day in the window", () => {
    const row = overlaySeries(DATES, H, [{ symbol: "CC", id: "cc" }]).values.get("CC")!;
    expect([...row.keys()]).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(row.get("2026-12-01")).toBe(100);
    expect(row.get("2026-12-02")).toBeCloseTo(110, 9);
    expect(row.get("2026-12-03")).toBeCloseTo(120, 9);
  });
  it("keeps a line inside the index's own days, so it never runs past the level", () => {
    const { values, lastDate } = overlaySeries(DATES, H, [{ symbol: "CC", id: "cc" }]);
    expect(values.get("CC")!.has("2026-12-04")).toBe(false);
    expect(lastDate).toBe("2026-12-03");
  });
  it("reports a constituent the archive does not carry as missing, with no line at all", () => {
    const { values, covered, missing } = overlaySeries(DATES, H, [{ symbol: "CC", id: "cc" }, { symbol: "NEW", id: "absent" }, { symbol: "NOID" }]);
    expect(covered).toEqual(["CC"]);
    expect(missing).toEqual(["NEW", "NOID"]);
    expect(values.has("NEW")).toBe(false);
  });
  it("treats a single usable observation as no line, because one point draws nothing", () => {
    expect(overlaySeries(DATES, H, [{ symbol: "THIN", id: "thin" }]).missing).toEqual(["THIN"]);
  });
  it("drops zero and negative prices rather than dividing by them", () => {
    expect(overlaySeries(DATES, H, [{ symbol: "BAD", id: "bad" }]).missing).toEqual(["BAD"]);
  });
  it("falls below 100 for a constituent that lost ground", () => {
    expect(overlaySeries(DATES, H, [{ symbol: "LINK", id: "link" }]).values.get("LINK")!.get("2026-12-02")).toBe(50);
  });
  it("returns everything missing when the archive has not loaded", () => {
    const { covered, missing, lastDate } = overlaySeries(DATES, null, [{ symbol: "CC", id: "cc" }]);
    expect(covered).toEqual([]); expect(missing).toEqual(["CC"]); expect(lastDate).toBeNull();
  });
  it("keeps the last observation of a day when a day has several", () => {
    expect(dailyCloses([[day("2026-12-01", 2), 1], [day("2026-12-01", 20), 9]]).get("2026-12-01")).toBe(9);
  });
});
