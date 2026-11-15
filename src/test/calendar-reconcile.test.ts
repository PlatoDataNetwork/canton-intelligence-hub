import { describe, expect, it } from "vitest";
import { reconcile, type CalData, type CalEvent } from "@/components/redesign/Calendar";

const ev = (id: string, start: string, source = "Canton Foundation"): CalEvent => ({ id, title: id, description: "", start, end: start, status: "Confirmed", network: "MainNet", type: "Upgrade", source, url: "https://sv-cal.canton.foundation/" });
const snap = (events: CalEvent[], ok = true): CalData => ({ checkedAt: "2026-11-15T12:00:00Z", events, sources: [{ name: "Canton Foundation", url: "https://sv-cal.canton.foundation/", ok, count: events.length, checkedAt: "2026-11-15T12:00:00Z" }] });

describe("Calendar refresh reconciliation", () => {
  it("keeps the last listings when an official source fails", () => {
    const obs = new Map<string, CalEvent>();
    const first = reconcile(null, snap([ev("a", "2026-11-20")]), obs);
    const failed = reconcile(first, snap([], false), obs);
    expect(failed.events.map((e) => e.id)).toEqual(["a"]);
    expect(failed.sources[0]!.lastSuccessAt).toBe("2026-11-15T12:00:00Z");
  });
  it("remembers the earlier date when an event is rescheduled", () => {
    const obs = new Map<string, CalEvent>();
    reconcile(null, snap([ev("a", "2026-11-20")]), obs);
    const moved = reconcile(null, snap([ev("a", "2026-11-23")]), obs);
    expect(moved.events[0]!.previousStart).toBe("2026-11-20");
  });
});
