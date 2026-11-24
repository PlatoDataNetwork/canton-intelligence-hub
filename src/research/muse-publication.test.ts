import { expect, it } from "vitest";
import { museRows } from "./muse-sync.server";

it("does not publish Muse briefings without a completed body", () => {
  const feed = { items: [
    { url: "https://example.com/unfinished", title: "Unfinished", content_text: "   " },
    { url: "https://example.com/ready", title: "Ready", content_text: "A completed factual briefing." },
  ] };
  const rows = museRows(feed, (value) => value);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.item.url).toBe("https://example.com/ready");
  expect(rows[0]?.article.article.markdown).toBe("A completed factual briefing.");
});