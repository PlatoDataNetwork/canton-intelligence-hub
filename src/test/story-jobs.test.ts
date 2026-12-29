/* The story gate inside the three jobs that write with the AI: nothing off topic is read or paid for, and the
   hourly, daily and publisher limits hold between runs and across the jobs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: (_prompt: string): string => "", scrape: "", pending: null as Promise<string> | null, pendingAfter: 0 }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: ai.pending && ai.prompts.length > ai.pendingAfter ? ai.pending : ai.pendingAfter && ai.prompts.length > ai.pendingAfter ? new Promise<string>(() => {}) : Promise.resolve(ai.reply(input[0]!.content)) } }; },
}));
vi.mock("@/research/article.server", () => ({
  scrapeArticle: async (url: string) => ({ title: "Scraped page", description: "", language: "en", sourceUrl: url, statusCode: 200, publishedTime: "", modifiedTime: "", author: "", markdown: ai.scrape, truncated: false }),
}));

import { processItems } from "@/intel/engine.server";
import { runBriefing } from "@/research/briefing.server";
import { runRewriteBatch as rewriteBatch } from "@/research/rewrite.server";
import { storyTally } from "@/research/story-limits.server";

const START = Date.parse("2026-12-24T06:10:00Z"), HOUR = 3_600_000;
const request = new Request("https://canton-signals.lovable.app/api/public/intel/process");
const TOPICS = ["validators approve upgrade", "treasury publishes audit", "wallet adds passkeys", "exchange lists futures", "bridge resumes transfers", "developers ship compiler"];
const headline = (i: number) => `Canton Network ${TOPICS[i % TOPICS.length]} alpha${i} bravo${i} charlie${i}`;
const sourceText = "Engineers shipped the change after months of testing across many clusters worldwide. ".repeat(14);
const pageReads = vi.fn();
let page = "";

function queue(i: number | string, over: Row = {}) {
  const source = { name: "Example", website: "https://example.com", priority: "P2", category: "publication", ...over["intel_sources"] };
  table("intel_items").push({ id: `item-${i}`, source_id: "coindesk", url: `https://example${i}.com/news/${i}`, title: "", summary: "", published_at: new Date(Date.now() - 60_000).toISOString(), status: "new", article_slug: null, ...over, intel_sources: source });
}
const item = (i: number | string) => table("intel_items").find((r) => r["id"] === `item-${i}`)!;
// These tests are about the other rules; the 20-minute rule has its own (write-clock.test.ts).
const run = () => { clearWriteClock(); return processItems(request) as Promise<Row>; };
const runRewriteBatch: typeof rewriteBatch = (...args) => { clearWriteClock(); return rewriteBatch(...args); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb();
  ai.prompts.length = 0; ai.scrape = sourceText; ai.pending = null; ai.pendingAfter = 0;
  ai.reply = () => JSON.stringify({ items: [{ n: 1, relevant: true, category: "Canton Network", impact: "Low", entities: [], headline: `Fresh report number ${ai.prompts.length} from our desk`, summary: "A summary.", body: "A complete short report." }] });
  page = `<main><p>Canton Network ${sourceText}</p></main>`;
  pageReads.mockReset().mockImplementation(async () => new Response(page, { headers: { "content-type": "text/html" } }));
  vi.stubGlobal("fetch", pageReads);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("intelligence job", () => {
  it("rejects off-topic items with no page read and no AI call", async () => {
    queue("falls", { title: "Bitcoin slides as traders await inflation data" });
    queue("casino", { source_id: "binance", intel_sources: { category: "registry" }, title: "Holiday trivia night returns to the office" });
    queue("price", { title: "Canton price prediction for the new year" });
    const result = await run();
    expect(result).toMatchObject({ published: 0, rejected: 3, eligible: 0 });
    for (const id of ["falls", "casino", "price"]) expect(item(id)).toMatchObject({ status: "rejected", relevance: "unrelated" });
    expect(pageReads).not.toHaveBeenCalled();
    expect(ai.prompts).toHaveLength(0);
  });

  it("makes no AI call for an empty queue, even with short published articles", async () => {
    table("intel_articles").push({ slug: "short", title: "Short", summary: "", body: "A short report.", status: "published", sources: [{ name: "Example", url: "https://example.com/a" }], updated_at: new Date().toISOString() });
    expect(await run()).toEqual({ skipped: "nothing new" });
    expect(pageReads).not.toHaveBeenCalled();
    expect(ai.prompts).toHaveLength(0);
    expect(table("intel_articles")[0]!["body"]).toBe("A short report.");
  });

  it("rejects a story whose original page fails the gate, without an AI call", async () => {
    queue(1, { title: headline(1) });
    page = `<main><p>${"Readable, but only a teaser. ".repeat(16)}</p></main>`; // under 400 characters it would be unreadable (intel-reading.test.ts)
    expect(await run()).toMatchObject({ published: 0, rejected: 1, heldByReason: { "too little source text": 1 } });
    expect(pageReads).toHaveBeenCalledTimes(1);
    expect(ai.prompts).toHaveLength(0);
    expect(item(1)["status"]).toBe("rejected");
  });

  it("writes the strongest story first and finds Registry companies named by a publication", async () => {
    queue("company", { title: "Fireblocks launches a redesigned custody wallet" });
    queue("official", { source_id: "canton-network", url: "https://www.canton.network/blog/a", title: "Community update for everyone", published_at: new Date(Date.now() - 5 * HOUR).toISOString(), intel_sources: { category: "official", priority: "P0" } });
    await run();
    expect(ai.prompts[0]).toContain("https://www.canton.network/blog/a");
    expect(await run()).toMatchObject({ published: 1 });
    expect(ai.prompts[1]).toContain("Fireblocks launches");
  });

  it("writes at most five stories in any rolling hour, counted between runs", async () => {
    for (let i = 0; i < 7; i++) queue(i, { title: headline(i) });
    for (let i = 0; i < 5; i++) await run();
    expect(ai.prompts).toHaveLength(5);
    vi.setSystemTime(START + HOUR - 60_000);
    expect(await run()).toMatchObject({ published: 0, eligible: 2 });
    expect(ai.prompts).toHaveLength(5);
    expect(table("intel_items").filter((r) => r["status"] === "new")).toHaveLength(2); // held back, not rejected
    vi.setSystemTime(START + HOUR + 60_000);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it("does not hold the network's own official hosts to the publisher limit, only to the hour and the day", async () => {
    for (let i = 0; i < 5; i++) queue(i, { source_id: "canton-network", url: `https://www.canton.network/blog/${i}`, title: headline(i), intel_sources: { category: "official", priority: "P0" } });
    for (let h = 0; h < 5; h++) { vi.setSystemTime(START + h * HOUR); await run(); }
    expect(ai.prompts).toHaveLength(5);
  });

  it("rejects for good a story the writer declines, and frees its place", async () => {
    queue(1, { title: headline(1) });
    ai.reply = () => JSON.stringify({ items: [{ n: 1, relevant: false }] });
    expect(await run()).toMatchObject({ published: 0, rejected: 1 });
    expect(item(1)["status"]).toBe("rejected");
    expect(stateOf("intel-process")["written"]).toEqual([]);
    await run();
    expect(ai.prompts).toHaveLength(1);
  });

  it("writes at most three stories per publisher in 24 hours, Hypernative included", async () => {
    for (let i = 0; i < 5; i++) queue(i, { source_id: "hypernative", url: `https://hypernative.io/blog/${i}`, title: `${TOPICS[i]} alpha${i} bravo${i} charlie${i}`, intel_sources: { category: "registry" } });
    page = `<script type="application/ld+json">{"@type":"Article","datePublished":"2026-12-23T10:00:00Z"}</script>${page}`;
    for (let h = 0; h < 8; h++) { vi.setSystemTime(START + h * HOUR); await run(); }
    expect(ai.prompts).toHaveLength(3);
    expect(table("intel_items").some((r) => r["status"] === "rejected")).toBe(false); // the exception still covers it
    expect(stateOf("intel-process")["written"].map((w: Row) => w["host"])).toEqual(Array(3).fill("hypernative.io"));
    vi.setSystemTime(START + 25 * HOUR);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it("writes at most sixty stories in 24 hours", async () => {
    const entry = (i: number) => ({ at: new Date(START - (2 + i / 10) * HOUR).toISOString(), url: `https://w${i}.com`, host: `w${i}.com`, title: `Earlier ${i}` });
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "intel-process", value: { written: Array.from({ length: 59 }, (_, i) => entry(i)) } });
    queue(1, { title: headline(1) }); queue(2, { title: headline(2) });
    expect(await run()).toMatchObject({ published: 1 });
    expect(await run()).toMatchObject({ published: 0, eligible: 1 });
    expect(ai.prompts).toHaveLength(1);
  });

  it("frees the place when the AI writes nothing, and does not pay for a failing story every run", async () => {
    queue(1, { title: headline(1) });
    ai.reply = () => "not JSON";
    expect(await run()).toHaveProperty("error");
    expect(stateOf("intel-process")["written"]).toEqual([]);
    await run();
    expect(ai.prompts).toHaveLength(1);
    expect(item(1)["status"]).toBe("new");
    vi.setSystemTime(START + 7 * HOUR);
    await run();
    expect(ai.prompts).toHaveLength(2);
  });
});

describe("limits across jobs", () => {
  it("gives a place back when jobs that start together would pass the limit", async () => {
    const save = (key: string) => (written: unknown[]) => memoryDb.from("feed_sync_state")["upsert"]({ key, value: { written } });
    const story = (n: number) => ({ url: `https://a${n}.com/1`, host: `a${n}.com`, title: headline(n) });
    const intel = storyTally(memoryDb, "intel-process", [], save("intel-process")), rewrite = storyTally(memoryDb, "rewrite", [], save("rewrite"));
    for (let n = 1; n <= 4; n++) expect(await intel.reserve(story(n))).toBe(true);
    const together = await Promise.all([intel.reserve(story(5)), rewrite.reserve(story(6))]);
    expect(together.filter(Boolean).length).toBeLessThanOrEqual(1);
    expect((await intel.today()).length).toBeLessThanOrEqual(5);
  });
});

const REPORT = "An opening paragraph written independently for this test report.\n\n## Background\n\n" + "Independent sentences describe the event in new language for readers. ".repeat(8);
function feedItem(id: string, over: Row) {
  const host = over["host"] ?? "example.com";
  table("feed_items").push({ id, url: `https://${host}/news/${id}`, host, title: "", description: "", project_ids: [], source_type: "web", published_at: new Date(Date.now() - 60_000).toISOString(), meta: {}, ...over });
}

describe("feed rewrite job", () => {
  beforeEach(() => { ai.reply = () => `# Desk report number ${ai.prompts.length} explains the news\n${REPORT}`; });

  it("never sends an off-topic or GitHub item to the AI, and shares the hour with the intelligence job", async () => {
    queue(1, { title: headline(1) });
    queue("extra-1", { title: "Canton Network validator clients adopt a new recovery module" });
    queue("extra-2", { title: "Canton Network settlement banks complete a reserve audit" });
    const intelReply = () => JSON.stringify({ items: [{ n: 1, relevant: true, headline: `Fresh report number ${ai.prompts.length} from our desk`, summary: "S.", body: "A report." }] });
    const rewriteReply = ai.reply;
    ai.reply = intelReply; await run(); await run(); await run(); ai.reply = rewriteReply; ai.prompts.length = 0;
    feedItem("off", { title: "Bitcoin slides as traders await inflation data" });
    feedItem("git", { title: "digital-asset/daml released v3 today", host: "github.com", source_type: "github" });
    feedItem("a", { title: headline(2), host: "a.com" });
    feedItem("b", { title: headline(3), host: "b.com" });
    feedItem("c", { title: headline(4), host: "c.com" });
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 2, heldByReason: { "not about the network or a Registry company": 1 } });
    expect(ai.prompts.join("\n")).not.toMatch(/Source URL: https:\/\/(example|github)\.com/);
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0 });
    expect(await run()).toEqual({ skipped: "nothing new" });
  });

  it("stores a story the writer declines as final and never sends it again", async () => {
    feedItem("weak", { title: headline(1) });
    ai.reply = () => "DECLINE";
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 0, heldByReason: { "declined by the writer": 1 } });
    expect(stateOf("rewrite")["written"]).toEqual([]);
    await runRewriteBatch(request);
    expect(ai.prompts).toHaveLength(1);
    expect(table("feed_articles")[0]).toMatchObject({ status: "failed", attempts: 3, error: "Rewrite rejected: held - declined by the writer" });
  });

  it("stores a story whose full text fails the gate as final, without an AI call", async () => {
    feedItem("thin", { title: headline(1) });
    ai.scrape = "Only a teaser paragraph.";
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 0, heldByReason: { "too little source text": 1 } });
    await runRewriteBatch(request);
    expect(ai.prompts).toHaveLength(0);
    expect(table("feed_articles")[0]).toMatchObject({ status: "failed", error: "Rewrite rejected: held - too little source text" });
  });
});

describe("rewrite runs inside the host's time limit", () => {
  const never = new Promise<string>(() => {});
  beforeEach(() => { vi.useRealTimers(); });

  it("stops waiting for an AI call that outlasts the run, records the attempt and always writes its state", async () => {
    feedItem("slow", { title: headline(1) });
    ai.pending = never;
    const started = Date.now();
    expect(await runRewriteBatch(request, { budgetMs: 400 })).toMatchObject({ ok: 0, failed: 1 });
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(table("feed_articles")[0]).toMatchObject({ status: "failed", attempts: 1 });
    expect(stateOf("rewrite")).toMatchObject({ lockUntil: 0, written: [], lastResult: { ok: 0, failed: 1 } });
    expect(stateOf("rewrite")["lastRun"]).toBeTruthy();
    // After three such attempts the story is final: no fourth AI call.
    await runRewriteBatch(request, { budgetMs: 400 }); await runRewriteBatch(request, { budgetMs: 400 });
    const calls = ai.prompts.length;
    expect(await runRewriteBatch(request, { budgetMs: 400 })).toMatchObject({ ok: 0, failed: 0 });
    expect(ai.prompts).toHaveLength(calls);
  });

  it("saves each story as soon as it is written, before a later one runs out of time", async () => {
    feedItem("a", { title: headline(1), host: "a.com" });
    feedItem("b", { title: headline(2), host: "b.com" });
    let call = 0;
    ai.reply = () => `# Desk report number ${++call} explains the news\n${REPORT}`;
    ai.pendingAfter = 1;
    expect(await runRewriteBatch(request, { budgetMs: 600 })).toMatchObject({ ok: 1, failed: 1 });
    expect(table("feed_articles").filter((r) => r["status"] === "ok")).toHaveLength(1);
    expect(stateOf("rewrite")["written"]).toHaveLength(1);
    expect(stateOf("rewrite")["lockUntil"]).toBe(0);
  });
});

describe("briefing job", () => {
  it("builds a briefing only from stories that pass the gate, and counts it", async () => {
    ai.reply = () => ([1, 2, 3].map((n) => `Our desk reports development number ${n} ||| A factual summary of the development, written for readers. ||| ${n}`).join("\n"));
    for (const n of [0, 1]) feedItem(`s${n}`, { title: headline(n), host: `h${n}.com`, project_ids: [`p${n}`] });
    feedItem("off", { title: "Bitcoin slides as traders await inflation data", project_ids: ["kraken"] });
    expect(await runBriefing(request)).toMatchObject({ skipped: "not enough new signals", found: 2 });
    expect(ai.prompts).toHaveLength(0);
    feedItem("s2", { title: headline(2), host: "h2.com", project_ids: ["p2"] });
    expect(await runBriefing(request)).toHaveProperty("published");
    expect(ai.prompts[0]).not.toContain("Bitcoin slides");
    expect(stateOf("briefing")["written"]).toHaveLength(1);
  });
});
