import { describe, expect, it } from "vitest";
import { isDue, type StoredCapture } from "./site-capture.server";

const now = Date.parse("2026-11-30T00:00:00Z");
const day = 24 * 3600e3;
const row = (o: Partial<StoredCapture>): StoredCapture => ({ project_id: "x", url: "https://x.io", image_url: null, meta: {}, captured_at: null, attempted_at: new Date(now).toISOString(), last_error: null, ...o });

describe("site capture refresh rule", () => {
  it("captures a company with nothing saved", () => expect(isDue(null, now)).toBe(true));
  it("keeps a saved image for 30 days", () => {
    const img = { image_url: "/i", captured_at: new Date(now - 29 * day).toISOString() };
    expect(isDue(row(img), now)).toBe(false);
    expect(isDue(row({ ...img, captured_at: new Date(now - 31 * day).toISOString() }), now)).toBe(true);
  });
  it("waits a day before retrying a failed capture", () => {
    expect(isDue(row({ attempted_at: new Date(now - 2 * 3600e3).toISOString() }), now)).toBe(false);
    expect(isDue(row({ attempted_at: new Date(now - 25 * 3600e3).toISOString() }), now)).toBe(true);
  });
});
