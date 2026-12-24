import { describe, expect, it, vi } from "vitest";
import { deliverMissingArticles } from "./feed-delivery.server";

const ready = { slug: "completed-drop", body: "Completed factual report.", published_at: "2026-11-25T09:45:00Z" };
function dbFor(articles: unknown[], listings: unknown[], failure: Error | null = null) {
  const filters: [string, string, unknown][] = [], reads: string[][] = [];
  const db = { from: (table: string) => {
    const builder = {
      select: () => builder,
      eq: (key: string, value: unknown) => { filters.push([table, key, value]); return builder; },
      order: () => builder,
      limit: async () => ({ data: table === "intel_articles" ? articles : (listings as { meta: { slug: string } }[]).map((l) => ({ slug: l.meta.slug })), error: failure }),
      in: async (_key: string, slugs: string[]) => { reads.push(slugs); return { data: (articles as { slug: string }[]).filter((a) => slugs.includes(a.slug)), error: failure }; },
    };
    return builder;
  } };
  return { db, filters, reads };
}

describe("15-minute completed-drop delivery", () => {
  it("repairs a missed completed article without rewriting or redating it", async () => {
    const { db, filters } = dbFor([ready, { slug: "unfinished", body: " " }], []);
    const publish = vi.fn(async () => undefined);
    expect(await deliverMissingArticles(db, publish)).toBe(1);
    expect(publish).toHaveBeenCalledWith(ready);
    expect(filters).toContainEqual(["intel_articles", "status", "published"]);
    expect(ready.published_at).toBe("2026-11-25T09:45:00Z");
  });
  it("leaves already-delivered articles exactly as they are, without reading a single article body", async () => {
    const { db, reads } = dbFor([ready], [{ meta: { slug: ready.slug } }]);
    const publish = vi.fn(async () => undefined);
    expect(await deliverMissingArticles(db, publish)).toBe(0);
    expect(publish).not.toHaveBeenCalled();
    expect(reads).toEqual([]);
  });
  it("reports failed delivery so it can be retried instead of claiming completion", async () => {
    const { db } = dbFor([ready], []);
    await expect(deliverMissingArticles(db, async () => { throw new Error("delivery failed"); })).rejects.toThrow("delivery failed");
    await expect(deliverMissingArticles(dbFor([], [], new Error("read failed")).db, vi.fn())).rejects.toThrow("read failed");
  });
});