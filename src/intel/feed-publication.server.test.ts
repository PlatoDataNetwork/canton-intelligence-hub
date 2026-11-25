import { beforeEach, expect, it, vi } from "vitest";
const { writes, save } = vi.hoisted(() => ({ writes: [] as string[], save: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (table: string) => ({ upsert: async (row: unknown) => { writes.push(table); return save(table, row); } }) } }));
import { publishToFeed } from "./engine.server";

const article = { slug: "complete", title: "Completed report", summary: "Factual summary.", body: "The complete report.", category: "Canton Network", verification: "Official source", impact: "Low", entities: [], sources: [{ name: "Canton Network", url: "https://www.canton.network/news" }], published_at: "2026-11-25T09:45:00Z" };
beforeEach(() => { writes.length = 0; save.mockReset(); save.mockResolvedValue({ error: null }); });
it("publishes a completed drop only after saving its readable article", async () => {
  await publishToFeed(article);
  expect(writes).toEqual(["feed_articles", "feed_items"]);
  expect(save.mock.calls[1]?.[1]).toMatchObject({ published_at: "2026-11-25T09:45:00Z", meta: { generator: "infiniti" } });
});
it("does not list an unfinished article", async () => {
  await expect(publishToFeed({ ...article, body: " " })).rejects.toThrow("completed body");
  expect(writes).toEqual([]);
});
it("does not publish a listing when its article could not be saved", async () => {
  save.mockResolvedValue({ error: new Error("storage failure") });
  await expect(publishToFeed(article)).rejects.toThrow("storage failure");
  expect(writes).toEqual(["feed_articles"]);
});