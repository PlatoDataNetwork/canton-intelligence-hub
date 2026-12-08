import { describe, expect, it } from "vitest";
import { csvCell, rowsFromFeed, toCsv } from "./convert";

describe("simple API converters", () => {
  it("quotes CSV cells with commas or quotes", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("plain")).toBe("plain");
  });
  it("turns feed items into rows with a CSV header", () => {
    const rows = rowsFromFeed("signals", { items: [{ id: "signals:1", title: "T", url: "https://x", content_text: "hi" }] });
    expect(rows).toHaveLength(1);
    expect(toCsv(rows).split("\r\n")[0]).toBe("dataset,id,title,url,published,summary");
  });
});
