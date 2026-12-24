/* Our headline is bought once per story: a rescan never overwrites a stored row, and the retitle step never asks
   the AI again about a story that already has, or was already refused, a headline of ours. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, memoryDb, resetDb, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: "" }));
const scan = vi.hoisted(() => ({ items: [] as Record<string, unknown>[] }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: Promise.resolve(ai.reply) } }; },
}));
vi.mock("@/research/muse-sync.server", () => ({ syncMuse: vi.fn(async () => 0) }));
vi.mock("@/research/feed.server", () => ({ scanCantonFeed: vi.fn(async () => ({ items: scan.items, meta: { nextCursor: 1, failed: 0 } })) }));

import { hashId, runFeedSync } from "@/research/feed-sync.server";
import { syncRss } from "@/research/rss-sync.server";
import { retitleBatch as repair } from "@/research/rewrite.server";

// These tests are about paying once per story; the half-hour rule has its own (write-clock.test.ts).
const retitleBatch: typeof repair = (...args) => { clearWriteClock(); return repair(...args); };
const request = new Request("https://canton-signals.lovable.app/api/public/feed-rewrite");
const URL_A = "https://example.com/news/a";
const OURS = "Tokenized repo settles on Canton for the first time", THEIRS = "Canton Network Completes First Tokenized Repo Trade";
const stored = (over: Row = {}): Row => ({ id: hashId(URL_A), url: URL_A, title: OURS, description: "Stored summary", host: "example.com", source_type: "web", project_ids: [], published_at: "2026-12-20T10:00:00.000Z", meta: { favicon: "f.png", source_title: THEIRS, retitled: true }, ...over });
const article = (over: Row = {}): Row => ({ url: URL_A, status: "ok", attempts: 1, article: { title: OURS, sourceTitle: THEIRS, markdown: "Body", rewritten: true, ...over } });

beforeEach(() => {
  resetDb(); ai.prompts.length = 0; ai.reply = "[]"; scan.items = [];
  process.env["LOVABLE_API_KEY"] = "test-key"; process.env["GITHUB_API_KEY"] = "test-gh";
  vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("website rescan", () => {
  it("keeps our headline and its meta when the scan finds the same story again, and still adds new stories", async () => {
    table("feed_items").push(stored());
    table("feed_sync_state").push({ key: "main", value: { rssAt: Date.now(), phase: "github" } });
    scan.items = [
      { url: URL_A + "/?utm=1#top", title: THEIRS, description: "Publisher summary", host: "example.com", kind: "web", projectIds: ["p"], age: "2026-12-21T10:00:00Z", favicon: "new.png" },
      { url: "https://example.com/news/b", title: "A second story appears on the site", description: "", host: "example.com", kind: "news", projectIds: [], age: "", favicon: "" },
    ];
    const report = await runFeedSync();
    expect(report).toMatchObject({ web: 2 });
    expect(table("feed_items")).toHaveLength(2);
    expect(table("feed_items")[0]).toEqual(stored());
    expect(table("feed_items")[1]).toMatchObject({ title: "A second story appears on the site", source_type: "news" });
  });

  it("keeps a stored story when the hourly feeds list it again", async () => {
    const url = "https://cantonnews.org/a";
    table("feed_items").push(stored({ id: hashId(url), url }));
    vi.stubGlobal("fetch", vi.fn(async (u: string) => new Response(String(u).includes("cantonnews") ? `<rss><item><title>${THEIRS}</title><link>${url}</link><description>x</description><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item></rss>` : "", { status: 200 })));
    expect(await syncRss(memoryDb, hashId)).toBe(0);
    expect(table("feed_items")[0]).toMatchObject({ title: OURS, meta: { retitled: true, source_title: THEIRS } });
  });
});

describe("headline repair", () => {
  it("gives a story back the headline already written for it, without an AI call", async () => {
    table("feed_items").push(stored({ title: THEIRS, meta: { favicon: "f.png" } }));
    table("feed_articles").push(article());
    expect(await retitleBatch(request)).toMatchObject({ retitled: 0, restored: 1 });
    expect(ai.prompts).toHaveLength(0);
    expect(table("feed_items")[0]).toMatchObject({ title: OURS, meta: { favicon: "f.png", source_title: THEIRS, retitled: true } });
    expect(await retitleBatch(request)).toMatchObject({ retitled: 0, restored: 0 });
  });

  it("asks the AI once for a published story that never had our headline, and never for an unpublished one", async () => {
    table("feed_items").push(stored({ title: THEIRS, meta: {} }), stored({ id: "unpublished", url: "https://example.com/news/c", title: "An unpublished story waits here", meta: {} }));
    table("feed_articles").push(article({ title: THEIRS, sourceTitle: undefined }));
    ai.reply = JSON.stringify([OURS]);
    expect(await retitleBatch(request)).toMatchObject({ retitled: 1, attempted: 1 });
    expect(ai.prompts).toHaveLength(1);
    expect(ai.prompts[0]).not.toContain("unpublished story");
    expect(table("feed_items")[0]).toMatchObject({ title: OURS, meta: { source_title: THEIRS, retitled: true } });
    expect(table("feed_articles")[0]!["article"]).toMatchObject({ title: OURS, sourceTitle: THEIRS });
    await retitleBatch(request);
    expect(ai.prompts).toHaveLength(1);
  });

  it("does not ask again when the AI's headline was unusable", async () => {
    table("feed_items").push(stored({ title: THEIRS, meta: {} }));
    table("feed_articles").push(article({ title: THEIRS, sourceTitle: undefined }));
    ai.reply = JSON.stringify([THEIRS]);
    expect(await retitleBatch(request)).toMatchObject({ retitled: 0, attempted: 1 });
    await retitleBatch(request); await retitleBatch(request);
    expect(ai.prompts).toHaveLength(1);
    expect(table("feed_items")[0]).toMatchObject({ title: THEIRS, meta: { retitled: false } });
  });
});
