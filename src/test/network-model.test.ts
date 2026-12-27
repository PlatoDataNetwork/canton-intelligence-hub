import { describe, expect, it } from "vitest";
import { APPLIES, SELF, VIEWS, VIEW_LABEL, activeFilters, applyPatch, coreInsights, countBy, filterGrants, filterTransfers, filterValidators, functionOf, parseState, plainChoice, sizeOf, toSearch, toValidators, weekTrend, type Core, type Transfer, type ValidatorRow } from "@/network/model";
import { layout } from "@/network/NetworkMap";

const state = (q: string) => parseState(Object.fromEntries(new URLSearchParams(q)));
const rows: ValidatorRow[] = [
  ["a::1", "", 0, 100, 0, "0.10.6", "2025-07-01", "2026-12-25T11:50:00Z"],
  ["b::2", "Digital-Asset-2", 0, 100, 50, "0.9.3", "2025-07-09", "2026-12-24T13:00:00Z"],
  ["c::3", "Digital-Asset-2", 0, 100, 10, "", "2026-01-02", ""],
];
const all = toValidators(rows, "2026-12-25T12:00:00Z");

describe("network view address", () => {
  it("round-trips every filter and the open record", () => {
    const q = "?view=validators&days=30&op=Digital-Asset-2&status=dormant&version=0.9.3&joined=2025-07&q=abc&sel=validator%7Eb%3A%3A2";
    expect(toSearch(state(q))).toBe(q);
  });
  it("drops unknown or hostile values", () => {
    expect(state("?view=admin&status=x&joined=2025&days=9&size=huge&sel=evil~1")).toEqual({ view: "map", days: 180 });
    expect(state("?q=<script>alert(1)</script>").q).not.toMatch(/[<>]/);
  });
  it("keeps old company links working", () => { expect(state("?focus=5-north")).toMatchObject({ view: "ecosystem", sel: { kind: "project", id: "5-north" } }); });
  it("opens the Explorer tab from its address, last in the list, with no page filter narrowing it", () => {
    expect(VIEWS.at(-1)).toBe("explorer");
    expect(VIEWS.indexOf("explorer")).toBe(VIEWS.indexOf("ecosystem") + 1);
    expect(VIEW_LABEL.explorer).toBe("Explorer");
    expect(state("?view=explorer")).toEqual({ view: "explorer", days: 180 });
    expect(toSearch(state("?view=explorer"))).toBe("?view=explorer");
    expect(toSearch(applyPatch(state("?view=ecosystem&cat=Custody"), { view: "explorer", sel: null }))).toBe("?view=explorer&cat=Custody");
    expect(Object.values(APPLIES).some((views) => views.includes("explorer"))).toBe(false);
  });
  it("clears a filter with null", () => { const s = applyPatch(state("?op=x&days=7"), { op: null, days: null }); expect(s).toEqual({ view: "map", days: 180 }); expect(activeFilters(s)).toEqual([]); });
});
describe("network figures", () => {
  it("measures recency from the time of the data", () => { expect(all.map((v) => v.status)).toEqual(["live", "recent", "dormant"]); });
  it("combines filters", () => {
    expect(filterValidators(all, state(`?op=${SELF}`)).map((v) => v.name)).toEqual(["a"]);
    expect(filterValidators(all, state("?op=Digital-Asset-2&joined=2025-07")).map((v) => v.name)).toEqual(["b"]);
    expect(filterValidators(all, state("?version=none")).map((v) => v.name)).toEqual(["c"]);
  });
  it("matches a party by name or full address", () => {
    const t = (id: number, from: string, to: string, amount: number): Transfer => ({ id, at: "2026-12-25T00:00:00Z", round: 1, amount, from, to, update: "u" });
    const list = [t(1, "x::1", "y::2", 0.5), t(2, "y::2", "z::3", 100_001)];
    expect(filterTransfers(list, state("?party=y"))).toHaveLength(2);
    expect(filterTransfers(list, state("?party=x::1"))).toHaveLength(1);
    expect(filterTransfers(list, state("?size=whale")).map((x) => x.id)).toEqual([2]);
    expect(sizeOf(1)).toBe("small");
    expect(filterGrants([{ id: 1, at: "2020-01-01", status: "", party: "x::1", amount: 1, reason: "", update: "" }], state("?days=30"), Date.parse("2026-12-25"))).toHaveLength(0);
  });
  it("leaves the unfinished day out of the weekly trend", () => {
    const days = Array.from({ length: 15 }, (_, i) => ({ day: `2026-12-${String(i + 1).padStart(2, "0")}`, tx: i < 7 ? 100 : i < 14 ? 150 : 1 }));
    expect(weekTrend(days)).toEqual({ now: 150, before: 100, change: 50 });
  });
  it("groups ledger calls by what they do", () => {
    expect(functionOf("AmuletRules_Transfer")).toBe("transfer");
    expect(functionOf("DsoRules_CastVote")).toBe("governance");
    expect(functionOf("ValidatorLicense_ReportActive")).toBe("heartbeat");
    expect(plainChoice("AmuletRules_Transfer")).toBe("Amulet Rules: transfer");
  });
  it("places every licence once on the map, inside its sponsor's sector", () => {
    const m = layout(all);
    expect(m.dots).toHaveLength(3);
    for (const d of m.dots) { const s = m.sectors.find((x) => x.key === d.key)!; expect(d.a).toBeGreaterThanOrEqual(s.from); expect(d.a).toBeLessThanOrEqual(s.to); }
  });
  it("computes insights only from the filtered licences", () => {
    const core = { totals: { version: "0.10.6" }, days: [], validators: rows } as unknown as Core;
    const quiet = coreInsights(core, all, state("?op=Digital-Asset-2")).find((i) => i.id === "quiet");
    expect(quiet?.lead).toBe("1 quiet"); expect(quiet?.body).toContain("In this selection, 50%");
    expect(countBy(all, (v) => v.sponsor)[0]?.value).toBe(2);
  });
});
