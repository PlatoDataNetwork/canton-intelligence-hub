import { describe, expect, it } from "vitest";
import observed from "../../public/canton/data/canton-network-revenue-observation.json";

describe("Canton network fee-burn observation", () => {
  it("preserves the publisher's exact protocol-level totals", () => {
    expect(observed.revenue30d).toBe(48857312);
    expect(observed.revenue24h).toBe(1734855);
    expect(observed.revenue30d).toBe(observed.fees30d);
    expect(observed.revenue24h).toBe(observed.fees24h);
  });
  it("keeps stale observations historical without inventing date windows", () => {
    expect(observed.sourceUpdatedAt).toBe("2026-09-30T09:20:51.683Z");
    expect(observed.historical).toBe(true);
    expect(observed.windowStart).toBeNull();
    expect(observed.windowEndExclusive).toBeNull();
  });
});