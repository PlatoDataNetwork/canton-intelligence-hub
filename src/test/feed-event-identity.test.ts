import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Item = { id: string; kind: string; url: string; title: string; description: string; origin: string; age: string; published: string; projectIds: string[] };
const source = readFileSync("public/canton/feed.js", "utf8");
const start = source.indexOf("  function merge(items) {");
const end = source.indexOf("  function readCache()", start);
if (start < 0 || end < 0) throw new Error("Feed merge missing");
const merge = new Function("validLive", "normaliseLive", "canon", "idFor", "dateOf", source.slice(start, end) + "; return merge;")(
  () => true, (item: Item) => item, (url: string) => url, (url: string) => url,
  (item: Item) => Date.parse(item.published || item.age),
) as (items: Item[]) => Item[];
const item = (id: string, published: string): Item => ({ id, kind: "github", url: "https://github.com/digital-asset/canton/commits/main", title: "New push", description: "", origin: "live", age: published, published, projectIds: ["digital-asset"] });

describe("every GitHub signal remains visible", () => {
  it("keeps separate updates pointing at the same repository commits page", () => {
    const result = merge([item("event-1", "2026-11-22T12:00:00Z"), item("event-2", "2026-11-23T00:00:00Z")]);
    expect(result.map((row) => row.id)).toEqual(["event-2", "event-1"]);
  });
  it("updates a cached event's timestamp instead of preserving stale time", () => {
    const result = merge([item("event-1", "2026-11-22T12:00:00Z"), item("event-1", "2026-11-23T00:00:00Z")]);
    expect(result).toHaveLength(1);
    expect(result[0]?.published).toBe("2026-11-23T00:00:00Z");
  });
});