import { describe, expect, it } from "vitest";
import { isSnapshotUsable } from "./snapshot-age";

const now = Date.parse("2026-11-29T12:00:00Z");
describe("daily Analytics snapshot age", () => {
  it("serves data pulled earlier today", () => {
    expect(isSnapshotUsable("2026-11-29T06:00:00Z", now)).toBe(true);
  });
  it("still serves yesterday's pull while today's job is pending", () => {
    expect(isSnapshotUsable("2026-11-28T06:00:00Z", now)).toBe(true);
  });
  it("treats a snapshot older than 36 hours as missing", () => {
    expect(isSnapshotUsable("2026-11-27T23:00:00Z", now)).toBe(false);
  });
  it("treats an absent date as missing", () => {
    expect(isSnapshotUsable(undefined, now)).toBe(false);
  });
});
