import { describe, expect, it } from "vitest";
import { briefingRows } from "./social-briefing";
describe("briefing repeats", () => {
  it("skips stories already used in an earlier briefing", () => {
    const now = new Date("2026-12-08T12:30:00Z");
    const rows = ["a", "b"].map((k) => ({ url: `https://x.test/${k}`, title: `Canton story ${k} about tokenization`, description: "Canton Network news", source_type: "web", published_at: "2026-12-08T12:10:00Z" }));
    const all = briefingRows(rows as never, now).map((r) => r.url);
    const next = briefingRows(rows as never, now, new Set(all)).map((r) => r.url);
    expect(next.some((u) => all.includes(u))).toBe(false);
  });
});
