import { describe, expect, it } from "vitest";
import { cipxWindow } from "./cipx-range";
const rows = ["2026-11-19", "2026-12-01", "2026-12-04", "2026-12-10", "2026-12-11"].map((date, i) => ({ date, value: 1000 + i }));
describe("cipxWindow", () => {
  it("24H keeps the previous close and today", () => expect(cipxWindow(rows, "24H").rows.map((r) => r.date)).toEqual(["2026-12-10", "2026-12-11"]));
  it("7D is inclusive back to 7 days before the last point", () => expect(cipxWindow(rows, "7D").rows.map((r) => r.date)).toEqual(["2026-12-04", "2026-12-10", "2026-12-11"]));
  it("All returns everything", () => expect(cipxWindow(rows, "All").rows).toHaveLength(5));
  it("Custom filters inclusive dates", () => expect(cipxWindow(rows, "Custom", "2026-12-01", "2026-12-04").rows).toHaveLength(2));
  it("Custom rejects reversed dates", () => expect(cipxWindow(rows, "Custom", "2026-12-05", "2026-12-01").error).toMatch(/before/));
});
