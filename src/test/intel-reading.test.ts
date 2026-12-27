/* The intel desk reads a page before it takes anything for a story, never writes from the feed summary alone, and
   moves on to the next story when a page is blocked, unreadable or refused. In-memory database, no real AI. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: (_prompt: string): string | Promise<string> => "" }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: Promise.resolve(ai.reply(input[0]!.content)) } }; },
}));

import { MAX_PAGE_READS, READ_MS, READ_TOTAL_MS, WRITE_RESERVE_MS, processItems } from "@/intel/engine.server";
import { readOriginal } from "@/intel/source-links";
import { publishGate } from "@/research/publish-run";
import { runSignalPublish } from "@/research/signal-publish.server";

const START = Date.parse("2026-12-24T06:10:00Z");
const request = new Request("https://canton-signals.lovable.app/api/public/signal-publish");
const TOPICS = ["validators approve upgrade", "treasury publishes audit", "wallet adds passkeys", "exchange lists futures", "bridge resumes transfers", "developers ship compiler"];
const headline = (i: number) => `Canton Network ${TOPICS[i % TOPICS.length]} alpha${i} bravo${i} charlie${i}`;
const sourceText = "Engineers shipped the change after months of testing across many clusters worldwide. ".repeat(14);
const REPORT = "An opening paragraph written independently for this test report.\n\n## Background\n\n" + "Independent sentences describe the event in new language for readers. ".repeat(8);
const INTEL_OK = JSON.stringify({ items: [{ n: 1, relevant: true, category: "Canton Network", impact: "Low", entities: [], headline: "Fresh report from our desk today", summary: "A summary.", body: "A complete short report." }] });
const SUMMARY = "A long feed summary that would once have been enough. ".repeat(20);

type Page = () => Response | Promise<Response>;
const html = (body: string, type = "text/html"): Page => () => new Response(body, { headers: { "content-type": type } });
const good: Page = html(`<main><p>Canton Network ${sourceText}</p></main>`);
const status = (code: number): Page => () => new Response("no", { status: code });
let pages: Record<string, Page> = {};
const pageReads = vi.fn();
const urlOf = (i: number | string) => `https://example${i}.com/news/${i}`;
/** The lower the number, the newer the story and the earlier its turn. */
function queue(i: number, page: Page, over: Row = {}) {
  pages[over["url"] ?? urlOf(i)] = page;
  table("intel_items").push({ id: `item-${i}`, source_id: "coindesk", url: urlOf(i), title: headline(i), summary: SUMMARY, published_at: new Date(Date.now() - (i + 1) * 60_000).toISOString(), status: "new", relevance: null, article_slug: null, ...over, intel_sources: { name: "Example", website: "https://example.com", priority: "P2", category: "publication" } });
}
const feedItem = (i: number, page: Page) => {
  pages[`https://feed${i}.com/news/${i}`] = page;
  table("feed_items").push({ id: `feed-${i}`, url: `https://feed${i}.com/news/${i}`, host: `feed${i}.com`, title: headline(i), description: "", project_ids: [], source_type: "web", published_at: new Date(Date.now() - 60_000).toISOString(), meta: {} });
};
const item = (i: number) => table("intel_items").find((r) => r["id"] === `item-${i}`)!;
const state = () => stateOf("intel-process");
const turn = () => stateOf("write-clock:intel")["lastWriteAt"];
const run = (opts: Parameters<typeof processItems>[1] = {}) => processItems(request, opts) as Promise<Row>;
const untouched = () => { expect(turn()).toBeUndefined(); expect(state()).toMatchObject({ lockUntil: 0, written: [] }); expect(ai.prompts).toHaveLength(0); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb(); pages = {};
  ai.prompts.length = 0;
  ai.reply = (prompt) => (prompt.startsWith("Source title:") ? `# Desk report explains the news in our words\n${REPORT}` : INTEL_OK);
  pageReads.mockReset().mockImplementation(async (url: string) => pages[url]!());
  vi.stubGlobal("fetch", pageReads);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("why a page cannot be read", () => {
  it("decides by status, content type and length, never by a message", async () => {
    const read = async (page: Page) => { pages["https://a.com/1"] = page; return readOriginal("https://a.com/1"); };
    for (const code of [401, 402, 403, 404, 410, 451]) expect(await read(status(code))).toEqual({ ok: false, permanent: true, status: code });
    for (const code of [429, 500, 502, 503]) expect(await read(status(code))).toEqual({ ok: false, permanent: false, status: code });
    expect(await read(html("%PDF", "application/pdf"))).toMatchObject({ ok: false, permanent: true });
    expect(await read(html(`<main><p>${"x".repeat(399)}</p></main>`))).toMatchObject({ ok: false, permanent: true });
    expect(await read(html(`<main><p>${"x".repeat(400)}</p></main>`))).toMatchObject({ ok: true });
    expect(await read(() => Promise.reject(new Error("403 in a message")))).toEqual({ ok: false, permanent: false });
  });
});

describe("intel desk: reading before writing", () => {
  it("skips a blocked page for good and publishes the next story from its full text, with one write turn", async () => {
    queue(0, status(403)); queue(1, good);
    const wrote = vi.fn();
    expect(await run({ run: { wrote, enter: () => true } })).toMatchObject({ published: 1, rejected: 1, unreadable: 1 });
    expect(item(0)).toMatchObject({ status: "rejected", relevance: "unreadable" });
    expect(item(1)).toMatchObject({ status: "used" });
    expect(ai.prompts).toHaveLength(1);
    expect(ai.prompts[0]).toContain(urlOf(1));
    expect(ai.prompts[0]).toContain(`Original article:\nCanton Network ${sourceText.trim()}`);
    expect(wrote).toHaveBeenCalledTimes(1);
    expect(turn()).toBeTruthy();
    expect(state()).toMatchObject({ lockUntil: 0, lastResult: { unreadable: 1 } });
    expect(state()["written"].map((w: Row) => w["url"])).toEqual([urlOf(1)]);
  });

  it("always gives the writer the original text, also when it is no longer than the feed summary", async () => {
    queue(0, good, { summary: "Canton Network summary. ".repeat(200) });
    expect(await run()).toMatchObject({ published: 1 });
    expect(ai.prompts[0]).toContain("Original article:\nCanton Network Engineers shipped");
  });

  it("takes no turn, no place and no writing job when every page is blocked, and the article step then runs in the slot", async () => {
    for (let i = 0; i < 6; i++) queue(i, status(403));
    feedItem(20, good);
    const result = await runSignalPublish(request) as Row;
    expect(result).toMatchObject({ published: { type: "article" }, aiCalls: 1, steps: { intel: "no readable source", article: "published" } });
    expect(pageReads.mock.calls.filter(([u]) => String(u).startsWith("https://example"))).toHaveLength(MAX_PAGE_READS);
    expect(turn()).toBeUndefined();
    expect(state()).toMatchObject({ lockUntil: 0, written: [], lastResult: { published: 0, unreadable: 4, rejected: 4 } });
    expect(ai.prompts).toHaveLength(1);
    expect(ai.prompts[0]).toMatch(/^Source title:/);
    expect(table("intel_items").filter((r) => r["status"] === "new")).toHaveLength(2); // for a later run
    expect(table("feed_articles").filter((r) => r["status"] === "ok")).toHaveLength(1);
  });

  it("leaves aiCalls at 0 when nothing at all can be read", async () => {
    queue(0, status(403));
    expect(await runSignalPublish(request)).toMatchObject({ published: null, aiCalls: 0, steps: { intel: "no readable source" } });
    untouched();
  });

  it.each([["503", status(503)], ["network error", () => Promise.reject(new Error("reset"))]] as [string, Page][])("keeps a story queued after a %s, uses the next one, and reads the first again after six hours", async (_name, page) => {
    queue(0, page); queue(1, good);
    expect(await run()).toMatchObject({ published: 1, rejected: 0, unreadable: 1 });
    expect(item(0)).toMatchObject({ status: "new", relevance: null });
    expect(state()["failed"]).toEqual({ [urlOf(0)]: new Date(START).toISOString() });
    clearWriteClock(); pageReads.mockClear(); pages[urlOf(0)] = good;
    await run();
    expect(pageReads).not.toHaveBeenCalled();
    vi.setSystemTime(START + 7 * 3_600_000);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it.each([402, 403, 429])("never pauses the desk for a publisher's %i", async (code) => {
    queue(0, status(code));
    await run();
    expect(state()["pausedReason"]).toBeUndefined();
    queue(1, good);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it("never calls the AI for a short or non-HTML page, however long the feed summary is", async () => {
    queue(0, html("<main><p>Canton Network teaser. Subscribe to read on.</p></main>")); queue(1, html("%PDF-1.7", "application/pdf"));
    expect(await run()).toMatchObject({ published: 0, rejected: 2, unreadable: 2 });
    for (const i of [0, 1]) expect(item(i)).toMatchObject({ status: "rejected", relevance: "unreadable" });
    untouched();
  });

  it("skips a blocked page of a source covered in full, and moves on from one without its publication date", async () => {
    const hyper = (i: number) => ({ source_id: "hypernative", url: `https://hypernative.io/blog/${i}` });
    queue(0, status(403), hyper(0)); queue(1, good, hyper(1)); queue(2, good);
    expect(await run()).toMatchObject({ published: 1, rejected: 1, unreadable: 1 });
    expect(item(0)).toMatchObject({ status: "rejected", relevance: "unreadable" });
    expect(item(1)["status"]).toBe("new");
    expect(Object.keys(state()["failed"])).toEqual(["https://hypernative.io/blog/1"]);
    expect(ai.prompts).toHaveLength(1);
    expect(ai.prompts[0]).toContain(urlOf(2));
  });

  it("moves on after the full text fails the gate", async () => {
    queue(0, html(`<main><p>${"Short text about something. ".repeat(16)}</p></main>`)); queue(1, good);
    expect(await run()).toMatchObject({ published: 1, rejected: 1, unreadable: 0, heldByReason: { "too little source text": 1 } });
    expect(item(0)).toMatchObject({ status: "rejected", relevance: "unrelated" });
    expect(ai.prompts).toHaveLength(1);
  });

  it("ends after one draft, also when it is declined", async () => {
    queue(0, good); queue(1, good);
    ai.reply = () => JSON.stringify({ items: [{ n: 1, relevant: false }] });
    expect(await run()).toMatchObject({ published: 0, rejected: 1 });
    expect(ai.prompts).toHaveLength(1);
    expect(item(1)["status"]).toBe("new");
  });

  it("keeps the shared limits when it moves on", async () => {
    const at = new Date(START - 2 * 3_600_000).toISOString();
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "rewrite", value: { written: [1, 2, 3].map((n) => ({ at, url: `https://example1.com/old/${n}`, host: "example1.com", title: `Earlier ${n}` })) } });
    queue(0, status(403)); queue(1, good); queue(2, good);
    expect(await run()).toMatchObject({ published: 1 });
    expect(pageReads).not.toHaveBeenCalledWith(urlOf(1), expect.anything());
    expect(item(1)["status"]).toBe("new");
  });
});

describe("intel desk: time and closing", () => {
  it("starts no further read without the time for writing", async () => {
    queue(0, status(403)); queue(1, good);
    expect(await run({ deadline: START + WRITE_RESERVE_MS + 500 })).toMatchObject({ published: 0, unreadable: 1 });
    expect(pageReads).toHaveBeenCalledTimes(1);
    untouched();
    expect(await run({ deadline: START + WRITE_RESERVE_MS + 1_500 })).toMatchObject({ published: 1 });
  });

  it("gives a page at most four seconds and all pages together at most eight, and keeps the stories queued", async () => {
    vi.useRealTimers();
    for (let i = 0; i < 4; i++) queue(i, () => new Promise<Response>(() => {})); // never answers, ignores the signal
    const started = Date.now();
    expect(await run()).toMatchObject({ published: 0, rejected: 0, unreadable: 2 });
    expect([READ_MS, READ_TOTAL_MS]).toEqual([4_000, 8_000]);
    expect(Date.now() - started).toBeLessThan(READ_TOTAL_MS + 500);
    expect(Object.keys(state()["failed"])).toEqual([urlOf(0), urlOf(1)]);
    untouched();
  }, 12_000);

  it("saves nothing more once the run is closed while a page is read, whatever the page answers", async () => {
    for (const page of [status(403), status(503), good]) {
      resetDb(); queue(1, good);
      const gate = publishGate();
      queue(0, () => { gate.close(); return page(); });
      expect(await run({ run: gate.run })).toMatchObject({ skipped: "run closed" });
      expect(pageReads).not.toHaveBeenCalledWith(urlOf(1), expect.anything());
      expect(item(0)).toMatchObject({ status: "new", relevance: null });
      expect(state()["failed"]).toEqual({});
      untouched();
    }
  });

  it("saves nothing more once the run is closed while the AI writes", async () => {
    for (const answer of [INTEL_OK, JSON.stringify({ items: [{ n: 1, relevant: false }] })]) {
      resetDb(); queue(0, good);
      const gate = publishGate();
      ai.reply = () => { gate.close(); return answer; };
      expect(await run({ run: gate.run })).toMatchObject({ skipped: "run closed" });
      expect(item(0)).toMatchObject({ status: "new", relevance: null });
      expect(table("intel_articles")).toHaveLength(0);
      expect(table("feed_items")).toHaveLength(0);
      expect(state()).toMatchObject({ lockUntil: 0, written: [] });
    }
  });

  it("releases the lock when the run breaks off", async () => {
    queue(0, good);
    await expect(run({ run: { wrote: () => { throw new Error("broken"); }, enter: () => true } })).rejects.toThrow("broken");
    expect(state()).toMatchObject({ lockUntil: 0, written: [], lastResult: { error: "broken" } });
  });

  it("never publishes two signals in one slot", async () => {
    queue(0, status(403)); queue(1, good); queue(2, good); feedItem(20, good);
    const [a, b] = await Promise.all([runSignalPublish(request), runSignalPublish(request)]) as Row[];
    expect([a, b].filter((r) => r!["published"])).toHaveLength(1);
    expect(table("feed_items").filter((r) => r["source_type"] === "muse")).toHaveLength(1);
    expect(table("feed_articles").filter((r) => r["status"] === "ok")).toHaveLength(1);
    expect(ai.prompts).toHaveLength(1);
  });
});
