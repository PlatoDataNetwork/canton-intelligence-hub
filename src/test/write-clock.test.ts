/* One rule for every job that writes with the AI: 20 minutes apart and at most three turns in a rolling hour. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: "" }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: Promise.resolve(ai.reply) } }; },
}));
const SOURCE = "Engineers shipped the change after months of testing across many clusters worldwide. ".repeat(14);
vi.mock("@/research/article.server", () => ({
  scrapeArticle: async (url: string) => ({ title: "Scraped page", description: "", language: "en", sourceUrl: url, statusCode: 200, publishedTime: "", modifiedTime: "", author: "", markdown: SOURCE, truncated: false }),
}));

import { processItems } from "@/intel/engine.server";
import { runBriefing } from "@/research/briefing.server";
import { retitleBatch, runRewriteBatch } from "@/research/rewrite.server";
import { takeWriteTurn, WRITE_EVERY_MINUTES, writeWait } from "@/research/write-clock.server";

const START = Date.parse("2026-12-24T06:00:00Z"), MINUTE = 60_000, TABLE = "feed_sync_state";
const request = new Request("https://example.test/api/public/feed-rewrite");
const TOPICS = ["validators approve upgrade", "treasury publishes audit", "wallet adds passkeys", "exchange lists futures", "bridge resumes transfers", "developers ship compiler"];
const headline = (i: number) => `Canton Network ${TOPICS[i % TOPICS.length]} alpha${i} bravo${i} charlie${i}`;
const story = (i: number, over: Row = {}) => table("feed_items").push({ id: `s${i}`, url: `https://h${i}.com/news/${i}`, host: `h${i}.com`, title: headline(i), description: "", project_ids: [`p${i}`], source_type: "web", published_at: new Date(Date.now() - MINUTE).toISOString(), meta: {}, ...over });
const queue = (i: number) => table("intel_items").push({ id: `i${i}`, source_id: "coindesk", url: `https://q${i}.com/news/${i}`, title: headline(i), summary: "", published_at: new Date(Date.now() - MINUTE).toISOString(), status: "new", article_slug: null, intel_sources: { name: "Example", website: "https://example.com", priority: "P2", category: "publication" } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb(); ai.prompts.length = 0; ai.reply = "";
  vi.stubGlobal("fetch", vi.fn(async () => new Response(`<main><p>Canton Network ${SOURCE}</p></main>`, { headers: { "content-type": "text/html" } })));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("the writing clock", () => {
  it("allows turns at 0, 20 and 40 minutes, refuses an early or fourth turn, and keeps jobs separate", async () => {
    expect(WRITE_EVERY_MINUTES).toBe(20);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(true);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(false);
    expect(await takeWriteTurn(memoryDb, TABLE, "briefing")).toBe(true);
    vi.setSystemTime(START + 10 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(false);
    expect(await writeWait(memoryDb, TABLE, "rewrite")).toBe(new Date(START + 19 * MINUTE).toISOString());
    vi.setSystemTime(START + 20 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(true);
    vi.setSystemTime(START + 40 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(true);
    vi.setSystemTime(START + 59 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(false);
    expect(await writeWait(memoryDb, TABLE, "rewrite")).toBe(new Date(START + 60 * MINUTE).toISOString());
    vi.setSystemTime(START + 60 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(true);
    expect(stateOf("write-clock:rewrite")["turns"]).toHaveLength(3);
  });

  it("treats an old lastWriteAt value as one turn", async () => {
    await memoryDb.from(TABLE)["upsert"]({ key: "write-clock:rewrite", value: { lastWriteAt: new Date(START).toISOString() } });
    vi.setSystemTime(START + 10 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(false);
    vi.setSystemTime(START + 20 * MINUTE);
    expect(await takeWriteTurn(memoryDb, TABLE, "rewrite")).toBe(true);
    expect(stateOf("write-clock:rewrite")).toMatchObject({ lastWriteAt: new Date(START + 20 * MINUTE).toISOString(), turns: [new Date(START).toISOString(), new Date(START + 20 * MINUTE).toISOString()] });
  });

  it("writes nothing when the clock cannot be read or saved", async () => {
    const broken = (read: boolean) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: read ? { message: "down" } : null }) }) }), upsert: async () => ({ error: { message: "down" } }) }) });
    await expect(takeWriteTurn(broken(true), TABLE, "rewrite")).rejects.toThrow("read failed");
    await expect(takeWriteTurn(broken(false), TABLE, "rewrite")).rejects.toThrow("save failed");
  });
});

describe("every writing job keeps to it", () => {
  it("articles: a schedule, a resume and a request by hand all wait, even after a failed call", async () => {
    for (let i = 0; i < 6; i++) story(i);
    await runRewriteBatch(request); // the empty answers are refused, but they were paid for
    const calls = ai.prompts.length;
    expect(calls).toBeGreaterThan(0);
    vi.setSystemTime(START + 5 * MINUTE);
    for (const opts of [{}, { resume: true }, { urls: ["https://h5.com/news/5"] }]) expect(await runRewriteBatch(request, opts)).toMatchObject({ skipped: "interval" });
    expect(ai.prompts).toHaveLength(calls);
    vi.setSystemTime(START + 20 * MINUTE);
    await runRewriteBatch(request);
    expect(ai.prompts.length).toBeGreaterThan(calls);
  });

  it("headline repair waits, and keeps its place", async () => {
    const add = (i: number) => { story(i); table("feed_articles").push({ url: `https://h${i}.com/news/${i}`, status: "ok", attempts: 1, article: { title: headline(i) } }); };
    ai.reply = "[]"; add(1);
    expect(await retitleBatch(request)).toMatchObject({ attempted: 1 });
    add(2);
    expect(await retitleBatch(request)).toMatchObject({ attempted: 0, skipped: "interval", next: 0 });
    expect(ai.prompts).toHaveLength(1);
    vi.setSystemTime(START + 20 * MINUTE);
    expect(await retitleBatch(request)).toMatchObject({ attempted: 1 });
  });

  it("briefings wait, a resume included", async () => {
    for (let i = 0; i < 3; i++) story(i);
    ai.reply = [1, 2, 3].map((n) => `Our desk reports development number ${n} ||| A factual summary of the development, written for readers. ||| ${n}`).join("\n");
    expect(await runBriefing(request)).toHaveProperty("published");
    for (let i = 3; i < 6; i++) story(i);
    expect(await runBriefing(request, { resume: true })).toMatchObject({ skipped: "interval" });
    expect(ai.prompts).toHaveLength(1);
    expect(stateOf("briefing")["lockUntil"]).toBe(0);
  });

  it("intel waits, a resume included, and keeps the story for later", async () => {
    queue(1); queue(2);
    await processItems(request);
    expect(ai.prompts).toHaveLength(1);
    expect(await processItems(request, { resume: true })).toMatchObject({ published: 0, waiting: "interval" });
    expect(ai.prompts).toHaveLength(1);
    expect(table("intel_items").filter((r) => r["status"] === "new")).toHaveLength(2);
    vi.setSystemTime(START + 20 * MINUTE);
    await processItems(request);
    expect(ai.prompts).toHaveLength(2);
  });
});
