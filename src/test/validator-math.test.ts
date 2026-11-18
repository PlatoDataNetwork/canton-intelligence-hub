import { describe, expect, it } from "vitest";
import { compareVersion, reliability, score, sponsorRanking, status, type Validator } from "@/validators/validator-math";

const now = Date.parse("2026-11-18T10:00:00Z");
const v = (o: Partial<Validator>): Validator => ({ id: "a::1", name: "a", sponsor: "SV-1", first: 0, last: 1000, miss: 0, version: "0.9.4", created: "2025-01-01", lastSeen: "2026-11-18T09:30:00Z", ...o });

describe("validator math", () => {
  it("classifies last-seen windows", () => {
    expect(status(v({}), now)).toBe("live");
    expect(status(v({ lastSeen: "2026-11-17T20:00:00Z" }), now)).toBe("recent");
    expect(status(v({ lastSeen: "2026-11-01T00:00:00Z" }), now)).toBe("idle");
    expect(status(v({ lastSeen: "" }), now)).toBe("dormant");
  });
  it("reliability is share of rounds not missed", () => {
    expect(reliability(v({ first: 0, last: 99, miss: 25 }))).toBe(0.75);
  });
  it("score weights reliability, recency and tenure", () => {
    expect(score(v({ first: 0, last: 100_000, miss: 0 }), now)).toBe(100);
    expect(score(v({ first: 0, last: 0, lastSeen: "" }), now)).toBe(50);
  });
  it("orders versions numerically", () => {
    expect(compareVersion("0.10.0", "0.9.4")).toBeGreaterThan(0);
  });
  it("ranks sponsors by validator count", () => {
    const r = sponsorRanking([v({ sponsor: "B" }), v({ sponsor: "A" }), v({ sponsor: "B", lastSeen: "" })], now);
    expect(r[0]).toEqual({ name: "B", total: 2, live: 1 });
  });
});
