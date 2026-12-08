import { describe, expect, it } from "vitest";
import { briefingRows, postsSignals, usedUrls } from "./social-briefing";

describe("X posting rules", () => {
  it("X accounts get only the briefing thread, no single Canton Signals posts", () => {
    expect(postsSignals("x")).toBe(false);
    expect(postsSignals("x_canton")).toBe(false);
    expect(postsSignals("x_infiniti")).toBe(false);
    expect(postsSignals("telegram")).toBe(true);
  });
  it("a story already posted as a single post is never reused in a briefing", () => {
    const now = new Date("2026-12-08T13:00:00Z");
    const rows = [1, 2, 3].map((i) => ({ url: `https://s.example/${i}`, title: `Story ${i}`, description: "", source_type: "web", published_at: new Date(now.getTime() - i * 60_000).toISOString() }));
    const used = usedUrls([{ kind: "signal", dedupe_key: "https://s.example/1", item_urls: null }, { kind: "briefing", dedupe_key: "2026-12-08T12:30", item_urls: ["https://s.example/2"] }]);
    expect(briefingRows(rows, now, used).map((r) => r.url)).toEqual(["https://s.example/3"]);
  });
});
