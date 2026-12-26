/* The article writer's one correction for copied passages, and the rule that the article writer and the intel desk
   never publish the same source page twice. In-memory database, no real AI. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: (_prompt: string): string | Promise<string> => "", scrape: "" }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: Promise.resolve(ai.reply(input[0]!.content)) } }; },
}));
vi.mock("@/research/article.server", () => ({
  scrapeArticle: async (url: string) => ({ title: "Scraped page", description: "", language: "en", sourceUrl: url, statusCode: 200, publishedTime: "", modifiedTime: "", author: "", markdown: ai.scrape, truncated: false }),
}));

import { processItems } from "@/intel/engine.server";
import { COPY_RUN_WORDS, copiedPassages, numberChanges, numbersIn } from "@/research/originality";
import { publishGate } from "@/research/publish-run";
import { CORRECTION_MIN_MS, DUPLICATE, rewriteAndStore, runRewriteBatch as rewriteBatch, validateRewrite } from "@/research/rewrite.server";
import { runSignalPublish } from "@/research/signal-publish.server";
import { enqueueSignals } from "@/research/signal-queue.server";
import { githubWaiting } from "@/research/feed-sync.server";
import { sourceAddress } from "@/research/source-address";
import { feedItemStory } from "@/research/story-select";
import { memoryDb } from "./memory-db";

const START = Date.parse("2026-12-24T06:10:00Z");
const request = new Request("https://canton-signals.lovable.app/api/public/feed-rewrite");
const TITLE = "Canton Network validators approve upgrade alpha1 bravo1 charlie1";
const SENTENCE = "Engineers shipped the change after months of testing across many clusters worldwide.";
const sourceText = `${SENTENCE} `.repeat(14) + "The service now covers 100 eligible securities and 25 validators.";
const BODY = "An opening paragraph written independently for this test report.\n\n## Background\n\n" + "Independent sentences describe the event in new language for readers. ".repeat(8) + "\n\nThe programme now spans 100 securities and 25 validators.";
/** Twenty words in a row that also stand in the source. */
const COPY = `${SENTENCE} Engineers shipped the change after months of testing`;
const FIRST = `# Desk report explains the news in our words\n${BODY}\n\n${COPY}.`;
const FIXED = `# Desk report explains the news in our words\n${BODY}\n\nAfter months of trials on clusters around the world, the engineers put it into service.`;
const isCorrection = (prompt: string) => prompt.startsWith("Passages to reword:");
const runRewriteBatch: typeof rewriteBatch = (...args) => { clearWriteClock(); return rewriteBatch(...args); };

function feedItem(id: string, over: Row = {}) {
  const host = over["host"] ?? "example.com";
  table("feed_items").push({ id, url: `https://${host}/news/${id}`, host, title: TITLE, description: "", project_ids: [], source_type: "web", published_at: new Date(Date.now() - 60_000).toISOString(), meta: {}, ...over });
}
function intelItem(id: string, over: Row = {}) {
  table("intel_items").push({ id, source_id: "coindesk", url: `https://example.com/news/${id}`, title: TITLE, summary: "", published_at: new Date(Date.now() - 60_000).toISOString(), status: "new", article_slug: null, ...over, intel_sources: { name: "Example", website: "https://example.com", priority: "P2", category: "publication" } });
}
const article = (url = "https://example.com/news/a") => table("feed_articles").find((r) => r["url"] === url);
const pageReads = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb();
  ai.prompts.length = 0; ai.scrape = sourceText;
  ai.reply = (prompt) => (isCorrection(prompt) ? FIXED : FIRST);
  pageReads.mockReset().mockImplementation(async () => new Response(`<main><p>Canton Network ${sourceText}</p></main>`, { headers: { "content-type": "text/html" } }));
  vi.stubGlobal("fetch", pageReads);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("copied passages (pure)", () => {
  it("names exactly what the check rejects, as it stands in our text, overlapping runs merged", () => {
    const report = FIRST.replace(/^# .+\n/, "");
    expect(validateRewrite(report, sourceText)).toBe("copies source text verbatim");
    expect(copiedPassages(report, sourceText)).toEqual([COPY]);
    expect(validateRewrite(FIXED.replace(/^# .+\n/, ""), sourceText)).toBeNull();
    expect(copiedPassages(FIXED, sourceText)).toEqual([]);
  });

  it("is as strict as before: 14 words in a row are copied, 13 are not, whatever the case or punctuation", () => {
    expect(COPY_RUN_WORDS).toBe(14);
    const words = Array.from({ length: 30 }, (_, i) => `word${i}`), source = words.join(" ");
    const filler = "Unrelated filler text stands here for length. ".repeat(10);
    const run = (n: number) => `${filler}\n\n## Part\n\n${words.slice(3, 3 + n).join(", ").toUpperCase()} — closing remark.`;
    expect(validateRewrite(run(13), source)).toBeNull();
    expect(copiedPassages(run(13), source)).toEqual([]);
    expect(validateRewrite(run(14), source)).toBe("copies source text verbatim");
    expect(copiedPassages(run(14), source)).toEqual([words.slice(3, 17).join(", ").toUpperCase()]);
    // Two separate runs stay two passages.
    const two = `${filler}\n\n## Part\n\n${words.slice(0, 14).join(" ")} and then, apart from it, ${words.slice(15, 30).join(" ")}`;
    expect(copiedPassages(two, source)).toEqual([words.slice(0, 14).join(" "), words.slice(15, 30).join(" ")]);
  });

  it("compares figures exactly, ignoring list numbering and thousands separators", () => {
    expect(numbersIn("1. Raised $1,250,000 in 2026.\n2. Up 4.5% from 100")).toEqual(["100", "1250000", "2026", "4.5"]);
    expect(numberChanges("100 securities, 25 validators", "25 validators and 100 securities")).toEqual({ missing: [], added: [] });
    expect(numberChanges("100 securities, 25 validators", "110 securities, 25 validators")).toEqual({ missing: ["100"], added: ["110"] });
  });
});

describe("one correction per article", () => {
  beforeEach(() => feedItem("a"));

  it("rewords the copied passages once and publishes the corrected article", async () => {
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 1, corrected: 1, failed: 0 });
    expect(ai.prompts).toHaveLength(2);
    // Our article and the passages are sent, not the source again.
    expect(ai.prompts[1]).toContain(`1. """${COPY}"""`);
    expect(ai.prompts[1]).toContain("Our article:\n# Desk report explains the news in our words");
    expect(ai.prompts[1]).not.toContain("Source article:");
    expect(article()).toMatchObject({ status: "ok", article: { title: "Desk report explains the news in our words", rewritten: true } });
    expect(article()!["article"].markdown).not.toContain(COPY);
    expect(table("feed_items")[0]).toMatchObject({ title: "Desk report explains the news in our words", meta: { retitled: true } });
    // One article: one place in the limits, and the run's result counts the correction.
    expect(stateOf("rewrite")).toMatchObject({ lastResult: { ok: 1, corrected: 1 } });
    expect(stateOf("rewrite")["written"]).toHaveLength(1);
  });

  it("rejects an article that is still copied after the correction, exactly as before, and never asks a third time", async () => {
    ai.reply = () => FIRST;
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, corrected: 0, failed: 1 });
    expect(ai.prompts).toHaveLength(2);
    expect(article()).toMatchObject({ status: "failed", attempts: 1, error: "Rewrite rejected: copies source text verbatim" });
    expect(stateOf("rewrite")["written"]).toEqual([]);
  });

  it("makes no second call when less than the minimum is left before the deadline", async () => {
    // 2.5 s are kept back for saving: the story's deadline is under six seconds away.
    expect(await runRewriteBatch(request, { budgetMs: CORRECTION_MIN_MS + 2_000 })).toMatchObject({ ok: 0, failed: 1 });
    expect(ai.prompts).toHaveLength(1);
    expect(article()).toMatchObject({ status: "failed", attempts: 1, error: "Rewrite rejected: copies source text verbatim" });
  });

  it("corrects only when copying is the only fault", async () => {
    ai.reply = () => `# Scraped page\n${BODY}\n\n${COPY}.`; // the publisher's headline as well
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 1 });
    expect(ai.prompts).toHaveLength(1);
    expect(article()).toMatchObject({ error: "Rewrite rejected: headline matches the source title" });
  });

  it("rejects a correction that lost a figure or brought a new one", async () => {
    for (const [from, to] of [["100 securities", "110 securities"], ["and 25 validators", "and its validators"], ["around the world", "around the world in 2027"]] as const) {
      resetDb(); feedItem("a"); ai.prompts.length = 0;
      ai.reply = (prompt) => (isCorrection(prompt) ? FIXED.replace(from, to) : FIRST);
      expect(FIXED).toContain(from);
      expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, corrected: 0, failed: 1 });
      expect(ai.prompts).toHaveLength(2);
      expect(article()).toMatchObject({ status: "failed", error: "Rewrite rejected: correction changed the figures" });
    }
  });

  it("runs every check again on the corrected text", async () => {
    ai.reply = (prompt) => (isCorrection(prompt) ? FIXED.replace("## Background", "Background") : FIRST);
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 1 });
    expect(article()).toMatchObject({ error: "Rewrite rejected: missing section headings" });
  });

  it("keeps working for a caller without a deadline", async () => {
    const story = feedItemStory(table("feed_items")[0] as never);
    const saved = await rewriteAndStore(request, "https://example.com/news/a", story);
    expect(saved.markdown).not.toContain(COPY);
    expect(ai.prompts).toHaveLength(2);
    expect(article()).toMatchObject({ status: "ok" });
  });

  it("saves nothing when the run was closed while the correction was being written", async () => {
    const story = feedItemStory(table("feed_items")[0] as never);
    const calls = vi.fn(), gate = publishGate(calls);
    ai.reply = (prompt) => { if (isCorrection(prompt)) gate.close(); return isCorrection(prompt) ? FIXED : FIRST; };
    await expect(rewriteAndStore(request, "https://example.com/news/a", story, gate.run, { deadline: Date.now() + 60_000 })).rejects.toThrow("the run was closed");
    expect(calls).toHaveBeenCalledTimes(1); // the correction is reported as an AI call (the batch reports the first)
    expect(article()).toBeUndefined();
    expect(table("feed_items")[0]!["title"]).toBe(TITLE);
  });

  it("saves nothing when the request's time ends during the correction", async () => {
    vi.useRealTimers();
    const story = feedItemStory({ ...table("feed_items")[0], published_at: new Date().toISOString() } as never);
    ai.reply = (prompt) => (isCorrection(prompt) ? new Promise<string>(() => {}) : FIRST);
    const limited = new Request(request.url, { signal: AbortSignal.timeout(300) });
    await expect(rewriteAndStore(limited, "https://example.com/news/a", story, undefined, { deadline: Date.now() + 60_000 })).rejects.toThrow("Rewrite rejected: copies source text verbatim");
    expect(ai.prompts).toHaveLength(2);
    expect(article()).toBeUndefined();
  });
});

describe("the publishing step with a corrected article", () => {
  const publish = () => runSignalPublish(new Request("https://canton-signals.lovable.app/api/public/signal-publish")) as Promise<Row>;
  const github = () => enqueueSignals(memoryDb, [githubWaiting({ id: "e1", type: "PushEvent", created_at: new Date(Date.now() - 60_000).toISOString(), actor: { login: "alice" }, repo: { name: "canton-network/splice" }, payload: { ref: "refs/heads/main", size: 1, commits: [{ message: "change" }] } }, { login: "canton-network", projectIds: ["canton-network"] })!]);
  beforeEach(() => { feedItem("a"); process.env["GITHUB_API_KEY"] = "test-gh"; });

  it("shows two AI calls for one writing job and publishes the one article", async () => {
    await github();
    const record = await publish();
    expect(record).toMatchObject({ published: { type: "article", title: "Desk report explains the news in our words", url: "https://example.com/news/a" }, aiCalls: 2, steps: { article: "published" } });
    expect(record["steps"]).not.toHaveProperty("briefing");
    expect(record["steps"]).not.toHaveProperty("github");
    expect(stateOf("rewrite")).toMatchObject({ lastResult: { ok: 1, corrected: 1 } });
    expect(table("feed_items").filter((r) => r["source_type"] === "github")).toHaveLength(0);
  });

  it("starts no other writing job after a failed correction, and the GitHub fallback still runs", async () => {
    await github();
    ai.reply = () => FIRST;
    const record = await publish();
    expect(record).toMatchObject({ published: { type: "github" }, aiCalls: 2, steps: { article: "failed", briefing: "skipped: one writing job per run", github: "published" } });
    expect(ai.prompts).toHaveLength(2);
    expect(ai.prompts.filter(isCorrection)).toHaveLength(1);
    expect(article()).toMatchObject({ status: "failed", error: "Rewrite rejected: copies source text verbatim" });
  });
});

describe("the same source page is never published twice", () => {
  const now = () => new Date().toISOString();
  beforeEach(() => { ai.reply = () => FIXED; });

  it("reads one address for every spelling of a page", () => {
    const same = ["https://cantonnews.org/dtcc-story", "http://www.cantonnews.org/dtcc-story/", "https://CantonNews.org/dtcc-story?utm_source=x#top"];
    expect(new Set(same.map(sourceAddress))).toEqual(new Set(["cantonnews.org/dtcc-story"]));
    expect(sourceAddress("https://cantonnews.org/other-story")).not.toBe(sourceAddress(same[0]!));
  });

  it("article writer: leaves out a page the intel desk took in the last 24 hours, whatever its title", async () => {
    feedItem("a");
    table("feed_sync_state").push({ key: "intel-process", value: { written: [{ at: now(), url: "http://www.example.com/news/a/?ref=feed#top", host: "example.com", title: "Something else entirely happened today somewhere" }] } });
    expect(await runRewriteBatch(request)).toMatchObject({ ok: 0, failed: 0, remaining: 0, heldByReason: { [DUPLICATE]: 1 } });
    expect(ai.prompts).toHaveLength(0);
    expect(article()).toBeUndefined();
  });

  it("article writer: leaves out a page a published intel article or briefing cites, also after the 24 hours", async () => {
    feedItem("a"); feedItem("b", { title: TITLE.replace("validators approve upgrade", "treasury publishes audit") }); feedItem("c", { title: TITLE.replace("validators approve upgrade", "wallet adds passkeys") });
    const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
    table("feed_items").push({ id: "intel-1", url: "https://canton.w3ai.io/signals-v2/x", host: "canton.w3ai.io", source_type: "muse", title: "Our intel article", published_at: old, meta: { generator: "infiniti", source_url: "https://www.example.com/news/a/", source_links: [{ source: "Example", url: "https://www.example.com/news/a/" }] } });
    table("feed_items").push({ id: "brief-1", url: "https://canton.w3ai.io/feed/y", host: "canton.w3ai.io", source_type: "muse", title: "Our briefing", published_at: old, meta: { generator: "canton-signals", source_url: "https://other.com/1", source_links: [{ source: "Other", url: "https://other.com/1" }, { source: "Example", url: "http://example.com/news/b?utm_medium=rss" }] } });
    expect(await runRewriteBatch(request, { limit: 1 })).toMatchObject({ ok: 1, heldByReason: { [DUPLICATE]: 2 }, stories: [{ url: "https://example.com/news/c" }] });
    expect(ai.prompts).toHaveLength(1);
    expect(ai.prompts[0]).toContain("Source URL: https://example.com/news/c");
  });

  it("intel desk: refuses for good a page the article writer already published", async () => {
    feedItem("a");
    table("feed_articles").push({ url: "https://example.com/news/a", status: "ok", article: { markdown: "x" }, attempts: 1 });
    intelItem("dup", { url: "http://www.example.com/news/a/?ref=feed", title: TITLE.replace("validators approve upgrade", "exchange lists futures") });
    clearWriteClock();
    expect(await processItems(request)).toMatchObject({ published: 0, rejected: 1, eligible: 0, heldByReason: { [DUPLICATE]: 1 } });
    expect(table("intel_items")[0]).toMatchObject({ status: "rejected" });
    expect(ai.prompts).toHaveLength(0);
    expect(pageReads).not.toHaveBeenCalled();
  });

  it("intel desk: refuses a page in the article writer's 24-hour list, and only waits for one still being written", async () => {
    intelItem("done", { url: "https://example.com/news/done" });
    intelItem("busy", { url: "https://example.com/news/busy", title: TITLE.replace("validators approve upgrade", "bridge resumes transfers") });
    table("feed_sync_state").push({ key: "rewrite", value: { written: [
      { at: now(), url: "https://www.example.com/news/done/", host: "example.com", title: "Our own headline for it" },
      { at: now(), url: "https://example.com/news/busy#x", host: "example.com", title: "Another headline", pending: true },
    ] } });
    clearWriteClock();
    expect(await processItems(request)).toMatchObject({ published: 0, rejected: 1, eligible: 0, heldByReason: { [DUPLICATE]: 2 } });
    expect(table("intel_items").map((r) => r["status"])).toEqual(["rejected", "new"]);
    expect(ai.prompts).toHaveLength(0);
    expect(pageReads).not.toHaveBeenCalled();
  });

  it("intel desk: still writes a page nobody has published", async () => {
    intelItem("free");
    ai.reply = () => JSON.stringify({ items: [{ n: 1, relevant: true, category: "Canton Network", impact: "Low", entities: [], headline: "Fresh report from our desk today", summary: "A summary.", body: "A complete short report." }] });
    clearWriteClock();
    expect(await processItems(request)).toMatchObject({ published: 1 });
  });
});
