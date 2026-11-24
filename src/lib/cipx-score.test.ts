import { describe, expect, it } from "vitest";
import { cipxScore } from "./cipx-score";

const now = Date.parse("2026-11-24T12:00:00Z");
const base = { title: "", description: null, host: null, source_type: "site", published_at: "2026-11-24T08:00:00Z", fetched_at: null };

describe("cipxScore", () => {
  it("is out of 100 across five 20-point parameters", () => {
    const s = cipxScore({ ...base, title: "Hello" }, now);
    expect(s.parts).toHaveLength(5);
    expect(s.parts.every((p) => p.max === 20 && p.points <= 20)).toBe(true);
    expect(s.total).toBe(s.parts.reduce((a, p) => a + p.points, 0));
  });
  it("awards the star only above 90", () => {
    const hi = cipxScore({ ...base, host: "canton.network", title: "Goldman and DTCC launch tokenized treasury settlement on Canton mainnet, $500 million", description: "Digital Asset partnership with BNY integrates the Global Synchronizer." }, now);
    expect(hi.total).toBeGreaterThan(90);
    expect(hi.star).toBe(true);
    expect(cipxScore({ ...base, title: "Weekly notes" }, now).star).toBe(false);
  });
});
