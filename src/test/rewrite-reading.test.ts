/* The article writer reads a page before it takes anything for it, and moves on to the next story when a page is
   blocked, unreadable or refused. In-memory database, no real AI and no real page. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const net = vi.hoisted(() => ({ prompts: [] as string[], reads: [] as string[], limits: [] as (AbortSignal | undefined)[], reply: (_prompt: string): string | Promise<string> => "", page: (_url: string): string | Promise<string> => "" }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { net.prompts.push(input[0]!.content); return { result: { text: (async () => net.reply(input[0]!.content))() } }; },
}));
vi.mock("@/research/article.server", async (original) => ({
  ...(await original<typeof import("@/research/article.server")>()),
  scrapeArticle: async (url: string, limit?: AbortSignal) => {
    net.reads.push(url); net.limits.push(limit);
    return { title: "Scraped page", description: "", language: "en", sourceUrl: url, statusCode: 200, publishedTime: "", modifiedTime: "", author: "", markdown: await net.page(url), truncated: false };
  },
}));

import { ArticleScrapeError } from "@/research/article.server";
import { publishGate } from "@/research/publish-run";
import { MAX_PAGE_READS, READ_MS, runRewriteBatch, SECOND_DRAFT_MS, WRITE_RESERVE_MS } from "@/research/rewrite.server";
import { runSignalPublish } from "@/research/signal-publish.server";

const START = Date.parse("2026-12-24T06:10:00Z");
const request = new Request("https://canton-signals.lovable.app/api/public/feed-rewrite");
const TOPICS = ["validators approve upgrade", "treasury publishes audit", "wallet adds passkeys", "exchange lists futures", "bridge resumes transfers", "developers ship compiler"];
const headline = (i: number) => `Canton Network ${TOPICS[i]} alpha${i} bravo${i} charlie${i}`;
const SOURCE = "Engineers shipped the change after months of testing across many clusters worldwide. ".repeat(14);
const GOOD = "# Desk report explains the news in our words\nAn opening paragraph written independently for this test report.\n\n## Background\n\n" + "Independent sentences describe the event in new language for readers. ".repeat(8);
const url = (i: number) => `https://h${i}.com/news/${i}`;
/** Story 0 is the newest, so the picker takes 0, 1, 2 … in that order. */
const story = (i: number, over: Row = {}) => table("feed_items").push({ id: `s${i}`, url: url(i), host: `h${i}.com`, title: headline(i), description: "", project_ids: [], source_type: "web", published_at: new Date(START - (i + 1) * 60_000).toISOString(), meta: {}, ...over });
const stories = (n: number) => { for (let i = 0; i < n; i++) story(i); };
const stored = (i: number) => table("feed_articles").find((r) => r["url"] === url(i));
const published = () => table("feed_articles").filter((r) => r["status"] === "ok");
const writeTurn = () => stateOf("write-clock:rewrite")["lastWriteAt"];
const refuse = (status: number) => { throw new ArticleScrapeError(`The publisher returned ${status}.`, 502, status); };
const spend = (ms: number) => vi.setSystemTime(Date.now() + ms);
const wrote = vi.fn();
const once = (opts: Parameters<typeof runRewriteBatch>[1] = {}) => runRewriteBatch(request, { limit: 1, retitle: false, run: publishGate(wrote).run, ...opts });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb(); wrote.mockReset();
  net.prompts.length = 0; net.reads.length = 0; net.limits.length = 0;
  net.page = () => SOURCE; net.reply = () => GOOD;
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("a page that cannot be read", () => {
  it("403 first, then a good story: one publish, the blocked story is final, one write turn", async () => {
    stories(3);
    net.page = (u) => {
      // Nothing may be taken while pages are still being read.
      expect(writeTurn()).toBeUndefined(); expect(wrote).not.toHaveBeenCalled(); expect(stateOf("rewrite")["written"]).toEqual([]);
      return u === url(0) ? refuse(403) : SOURCE;
    };
    expect(await once()).toMatchObject({ ok: 1, failed: 1, unreadable: 1, remaining: 1, stories: [{ url: url(1) }] });
    expect(stored(0)).toMatchObject({ status: "failed", attempts: 3, error: "The publisher returned 403." });
    expect(net.reads).toEqual([url(0), url(1)]);
    expect(wrote).toHaveBeenCalledTimes(1);
    expect(writeTurn()).toBe(new Date(START).toISOString());
    expect(stateOf("rewrite")).toMatchObject({ written: [{ url: url(1) }], lastResult: { ok: 1, unreadable: 1 } });
  });

  it("all pages blocked: no write turn, no AI call, no story place, four reads at most", async () => {
    stories(6);
    net.page = () => refuse(403);
    const record = await runSignalPublish(request) as Row;
    expect(record).toMatchObject({ published: null, aiCalls: 0, steps: { article: "no readable source" } });
    expect(record["steps"].briefing).not.toBe("skipped: one writing job per run"); // the briefing had its turn
    expect(net.reads.filter((u) => u.startsWith("https://h"))).toHaveLength(MAX_PAGE_READS);
    expect(MAX_PAGE_READS).toBe(4);
    expect(writeTurn()).toBeUndefined();
    expect(stateOf("rewrite")).toMatchObject({ written: [], lastResult: { ok: 0, failed: 4, unreadable: 4, remaining: 2 } });
    expect(net.prompts).toHaveLength(0);
  });

  it.each([401, 402, 403, 404, 410, 451])("publisher %i is final after the first try and never pauses the writer", async (status) => {
    story(0);
    net.page = () => refuse(status);
    expect(await once()).toMatchObject({ failed: 1, unreadable: 1, pausedReason: undefined });
    expect(stored(0)).toMatchObject({ status: "failed", attempts: 3 });
    expect(stateOf("rewrite")["pausedReason"]).toBeUndefined();
  });

  it("a page without a readable article is final after the first try", async () => {
    story(0);
    net.page = () => { throw new ArticleScrapeError("The publisher page had no readable article.", 422); };
    await once();
    expect(stored(0)).toMatchObject({ attempts: 3, error: "The publisher page had no readable article." });
  });

  it.each([
    ["429", () => refuse(429)], ["503", () => refuse(503)],
    ["a time-out", () => { throw new DOMException("The operation timed out.", "TimeoutError"); }],
    ["a network error", () => { throw new TypeError("fetch failed"); }],
  ])("%s is tried again in a later run, up to three times, and the next story is tried now", async (_name, fail) => {
    stories(2);
    net.page = (u) => (u === url(0) ? fail() : SOURCE);
    expect(await once()).toMatchObject({ ok: 1, failed: 1, unreadable: 1, pausedReason: undefined, stories: [{ url: url(1) }] });
    expect(stored(0)).toMatchObject({ status: "failed", attempts: 1 });
    for (const attempts of [2, 3]) { clearWriteClock(); await once(); expect(stored(0)).toMatchObject({ attempts }); }
    clearWriteClock();
    const reads = net.reads.length;
    await once();
    expect(net.reads).toHaveLength(reads);
  });

  it("ends a read that never answers at its own limit of five seconds, and tries the next story", async () => {
    stories(2);
    const asked: number[] = [], real = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => { asked.push(ms); return real(ms <= READ_MS ? 20 : ms); });
    net.page = (u) => (u === url(0) ? new Promise<string>(() => {}) : SOURCE);
    expect(await once()).toMatchObject({ ok: 1, unreadable: 1 });
    expect(READ_MS).toBe(5_000);
    expect(asked.slice(0, 2)).toEqual([READ_MS, READ_MS]);
    expect(net.limits.every((l) => l instanceof AbortSignal)).toBe(true);
    expect(stored(0)).toMatchObject({ attempts: 1, error: "The publisher did not answer in time." });
  });

  it("starts no other read when no time for a write would be left, and shortens one that would eat into it", async () => {
    stories(2);
    net.page = () => { spend(24_000 - WRITE_RESERVE_MS - 500); return refuse(403); };
    await once({ budgetMs: 24_000 });
    expect(net.reads).toEqual([url(0)]);

    resetDb(); stories(2); net.reads.length = 0;
    const asked = vi.spyOn(AbortSignal, "timeout");
    net.page = (u) => { if (u === url(0)) { spend(24_000 - WRITE_RESERVE_MS - 2_000); return refuse(403); } return SOURCE; };
    expect(await once({ budgetMs: 24_000 })).toMatchObject({ ok: 1 });
    expect(asked.mock.calls[1]![0]).toBe(2_000);
  });

  it("moves on after the gate refuses the full text, without using a write turn for it", async () => {
    stories(2);
    net.page = (u) => (u === url(0) ? "Only a teaser." : (expect(writeTurn()).toBeUndefined(), SOURCE));
    expect(await once()).toMatchObject({ ok: 1, failed: 0, unreadable: 0, remaining: 0, heldByReason: { "too little source text": 1 }, stories: [{ url: url(1) }] });
    expect(stored(0)).toMatchObject({ attempts: 3, error: "Rewrite rejected: held - too little source text" });
    expect(wrote).toHaveBeenCalledTimes(1);
  });

  it("a blocked story does not hold back the same event from another publisher", async () => {
    story(0); story(1, { title: headline(0) });
    net.page = (u) => (u === url(0) ? refuse(403) : SOURCE);
    expect(await once()).toMatchObject({ ok: 1, stories: [{ url: url(1) }] });
  });

  it("keeps the shared limits while it moves on: same event and full publishers are left out, a full hour reads nothing", async () => {
    const written = (list: [string, string][]) => list.map(([host, title], n) => ({ at: new Date(START - (n + 2) * 3_600_000).toISOString(), url: `https://${host}/w${n}`, host, title }));
    stories(4);
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "briefing", value: { written: written([["x.com", headline(1)], ["h2.com", "Earlier one"], ["h2.com", "Earlier two"], ["h2.com", "Earlier three"]]) } });
    net.page = (u) => (u === url(0) ? refuse(403) : SOURCE);
    expect(await once()).toMatchObject({ ok: 1, stories: [{ url: url(3) }] });
    expect(net.reads).toEqual([url(0), url(3)]);

    resetDb(); stories(2); net.reads.length = 0;
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "briefing", value: { written: [1, 2, 3, 4, 5].map((n) => ({ at: new Date(START - n * 60_000).toISOString(), url: `https://w${n}.com`, host: `w${n}.com`, title: `Earlier ${n}` })) } });
    expect(await once()).toMatchObject({ ok: 0, failed: 0, remaining: 2 });
    expect(net.reads).toEqual([]);
  });

  it("moves on inside a list of addresses asked for by hand too", async () => {
    stories(3);
    net.page = (u) => (u === url(0) ? refuse(404) : SOURCE);
    expect(await once({ urls: [url(0), url(2)] })).toMatchObject({ ok: 1, unreadable: 1, stories: [{ url: url(2) }] });
    expect(net.reads).toEqual([url(0), url(2)]);
  });
});

describe("a second draft", () => {
  it.each([["rejected", "Too short.", 1], ["declined", "DECLINE", 3]])("a %s draft, then a good story: one publish under one write turn", async (_name, answer, attempts) => {
    stories(3);
    net.reply = () => (net.prompts.length === 1 ? answer : (spend(1_000), GOOD));
    expect(await once()).toMatchObject({ ok: 1, unreadable: 0, remaining: 1, stories: [{ url: url(1) }] });
    expect(net.prompts).toHaveLength(2);
    expect(stored(0)).toMatchObject({ status: "failed", attempts });
    expect(writeTurn()).toBe(new Date(START).toISOString());
    expect(stateOf("rewrite")["written"]).toMatchObject([{ url: url(1) }]);
  });

  it("two refused drafts end the run", async () => {
    stories(5);
    net.reply = () => "Too short.";
    expect(await once()).toMatchObject({ ok: 0, failed: 2, unreadable: 0, remaining: 3 });
    expect(net.prompts).toHaveLength(2);
    expect(net.reads).toHaveLength(2);
    expect(stateOf("rewrite")["written"]).toEqual([]);
  });

  it("needs about eleven seconds of the run's own budget", async () => {
    for (const [left, drafts] of [[SECOND_DRAFT_MS - 1, 1], [SECOND_DRAFT_MS, 2]] as const) {
      resetDb(); stories(2); net.prompts.length = 0; vi.setSystemTime(START);
      net.reply = () => { if (net.prompts.length > 1) return GOOD; vi.setSystemTime(START + 24_000 - left); return "Too short."; };
      await once({ budgetMs: 24_000 });
      expect(net.prompts).toHaveLength(drafts);
    }
    expect(SECOND_DRAFT_MS).toBe(11_000);
  });

  it.each([402, 403, 429])("is not started after the AI account answered %i", async (statusCode) => {
    stories(2);
    net.reply = () => { throw Object.assign(new Error("account"), { statusCode }); };
    const result = await once();
    expect(net.prompts).toHaveLength(1);
    expect(net.reads).toHaveLength(1);
    expect(stored(0)).toBeUndefined();
    expect((result as Row)["pausedReason"]).toBe(statusCode === 429 ? undefined : `AI gateway ${statusCode}: account`);
    expect(stateOf("rewrite")["pausedReason"]).toBe(statusCode === 429 ? undefined : `AI gateway ${statusCode}: account`);
  });

  it("is not started after the AI ran out of time", async () => {
    stories(2);
    net.reply = () => { throw Object.assign(new Error("Rewrite stopped: no answer inside the run's time limit"), { statusCode: 504 }); };
    expect(await once()).toMatchObject({ ok: 0, failed: 1, unreadable: 0 });
    expect(net.reads).toHaveLength(1);
    expect(stored(0)).toMatchObject({ attempts: 1 });
  });
});

describe("one signal per run", () => {
  it("with limit 1 never publishes two, whatever came before", async () => {
    stories(6);
    net.page = (u) => (u === url(0) ? refuse(403) : SOURCE);
    net.reply = () => (net.prompts.length === 1 ? "Too short." : GOOD);
    expect(await once()).toMatchObject({ ok: 1, failed: 2, unreadable: 1, remaining: 3 });
    expect(published()).toHaveLength(1);
    expect(net.reads).toHaveLength(3);
  });

  it("a run closed while a page is read or a draft is written saves nothing more and starts nothing more", async () => {
    for (const at of ["blocked", "refused by the gate", "read", "rejected", "declined", "written"]) {
      resetDb(); stories(3); net.prompts.length = 0; net.reads.length = 0;
      const gate = publishGate();
      const reading = ["blocked", "refused by the gate", "read"].includes(at);
      net.page = () => { if (reading) gate.close(); return at === "blocked" ? refuse(403) : at === "refused by the gate" ? "Only a teaser." : SOURCE; };
      net.reply = () => { gate.close(); return at === "rejected" ? "Too short." : at === "declined" ? "DECLINE" : GOOD; };
      expect(await once({ run: gate.run })).toMatchObject({ ok: 0 });
      expect(table("feed_articles"), at).toEqual([]);
      expect(net.reads, at).toHaveLength(1);
      expect(net.prompts, at).toHaveLength(reading ? 0 : 1);
      expect(writeTurn() === undefined, at).toBe(reading);
      expect(table("feed_items")[0]!["title"]).toBe(headline(0));
      expect(stateOf("rewrite")).toMatchObject({ lockUntil: 0, written: [] }); // the lock is still released
    }
  });
});
