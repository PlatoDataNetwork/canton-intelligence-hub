/* Crypto Briefings: at most one article per call and nine per rolling hour, only from Crypto Compass, and never at the
   expense of the 10-minute Canton signal. In-memory database, simulated pages and AI. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ calls: [] as { prompt: string; instructions: string }[], n: 0, reply: (_prompt: string): string | Promise<string> => "" }));
const sent = vi.hoisted(() => [] as string[]);
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[], instructions: string) => { ai.calls.push({ prompt: input[0]!.content, instructions }); return { result: { text: Promise.resolve().then(() => ai.reply(input[0]!.content)) } }; },
}));
vi.mock("@/lib/server/public-db", async () => ({ publicDb: () => memoryDb }));
vi.mock("@/lib/server/background", () => ({ runInBackground: (task: () => Promise<unknown>) => task() })); // no Worker runtime here
vi.mock("@/research/social-x.server", () => ({ createXPublisher: () => ({ send: async (text: string) => { sent.push(text); return "1"; } }) }));

import { CRYPTO_KEY, WINDOW_MAX, WINDOW_MS, runCryptoBriefing } from "@/intel/crypto-briefings.server";
import { MAX_PAGE_READS, backfillFeed, collect, processItems } from "@/intel/engine.server";
import { CRYPTO_SOURCE } from "@/intel/intel";
import { runSignalPublish } from "@/research/signal-publish.server";
import { runSocial } from "@/research/social.server";
import { Route } from "@/routes/api/public/crypto-briefings";

const START = Date.parse("2026-12-28T10:00:00Z"), MIN = 60_000, HOUR = 60 * MIN;
const request = new Request("https://canton-signals.lovable.app/api/public/crypto-briefings");
const NEWS = ["Vietnam licenses crypto exchange", "Bitcoin miners retire hardware", "Tether freezes stolen wallets", "Ethereum clients patch consensus", "Regulators approve stablecoin custody", "Solana validators replace firmware", "Binance settles sanctions lawsuit", "Kraken acquires derivatives broker"];
const title = (i: number) => `${NEWS[i % NEWS.length]} alpha${i} bravo${i} charlie${i}`;
const urlOf = (i: number) => `https://cryptocompass.com/articles/${i}`;
const TEXT = "Officials published the decision after months of review across several agencies. ".repeat(16);
const page = (text = TEXT) => () => new Response(`<main><p>${text}</p></main>`, { headers: { "content-type": "text/html" } });
const status = (code: number) => () => new Response("no", { status: code });
let pages: Record<string, () => Response> = {};
const pageReads = vi.fn();
const answer = (over: Row = {}) => { const n = ++ai.n; return JSON.stringify({ items: [{ n: 1, relevant: true, category: "Ecosystem & Markets", impact: "Low", entities: [], headline: `Desk${n} writes${n} original${n} headline${n}`, summary: "A summary.", body: "A complete short report.", ...over }] }); };
/** The lower the number, the newer the story. */
function queue(i: number, over: Row = {}, read = page()) {
  pages[urlOf(i)] = read;
  table("intel_items").push({ id: `item-${i}`, source_id: CRYPTO_SOURCE, url: urlOf(i), title: title(i), summary: "", published_at: new Date(Date.now() - (i + 1) * MIN).toISOString(), status: "new", relevance: null, article_slug: null, intel_sources: { name: "Crypto Compass", website: "https://cryptocompass.com", priority: "P1", category: "infiniti" }, ...over });
}
const item = (i: number) => table("intel_items").find((r) => r["id"] === `item-${i}`)!;
const state = () => stateOf(CRYPTO_KEY);
const run = (opts = {}) => runCryptoBriefing(request, opts) as Promise<Row>;
const listed = () => table("feed_items").filter((r) => r["meta"]?.desk === "crypto");
const setState = (key: string, value: Row) => memoryDb.from("feed_sync_state")["upsert"]({ key, value });
const nothing = () => { expect(ai.calls).toHaveLength(0); expect(listed()).toHaveLength(0); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb(); pages = {}; ai.calls.length = 0; ai.n = 0; sent.length = 0;
  ai.reply = () => answer();
  pageReads.mockReset().mockImplementation(async (url: string) => pages[url]!());
  vi.stubGlobal("fetch", pageReads);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("nine per rolling hour", () => {
  it("publishes one per call, nine in a rolling hour, and starts again when the oldest expires", async () => {
    for (let i = 0; i < 12; i++) queue(i);
    for (let call = 0; call < 10; call++) {
      vi.setSystemTime(START + call * 6 * MIN);
      const result = await run();
      expect(result).toMatchObject(call < WINDOW_MAX ? { published: 1 } : { published: 0, skipped: "rolling-hour limit reached" });
    }
    expect(listed()).toHaveLength(9);
    expect(ai.calls).toHaveLength(9);
    vi.setSystemTime(START + WINDOW_MS);
    expect(await run()).toMatchObject({ published: 1 });
    expect(listed()).toHaveLength(10);
  });

  it("lets one of several overlapping calls write, also on the very first run", async () => {
    for (let i = 0; i < 8; i++) queue(i);
    for (let round = 0; round < 2; round++) {
      const results = await Promise.all([run(), run(), run(), run()]);
      expect(results.filter((r) => r["published"] === 1)).toHaveLength(1);
      expect(results.filter((r) => r["skipped"] === "locked")).toHaveLength(3);
    }
    expect(listed()).toHaveLength(2);
    await Promise.all([run(), run()]); await run(); await Promise.all([run(), run()]);
    expect(listed()).toHaveLength(5);
  });

  it("does not reset at a fixed half-hour boundary", async () => {
    for (let i = 0; i < 12; i++) queue(i);
    for (let i = 0; i < 9; i++) {
      vi.setSystemTime(START + (29 + i) * MIN);
      expect(await run()).toMatchObject({ published: 1 });
    }
    expect(listed()).toHaveLength(9);
    vi.setSystemTime(START + 38 * MIN);
    expect(await run()).toMatchObject({ published: 0, skipped: "rolling-hour limit reached" });
    vi.setSystemTime(START + 89 * MIN);
    expect(await run()).toMatchObject({ published: 1 });
    expect(listed()).toHaveLength(10);
  });

  it("takes over an expired lock, and the run that lost it publishes nothing", async () => {
    queue(0); queue(1);
    let second: Row | undefined;
    ai.reply = async () => {
      if (!second) { second = {}; vi.setSystemTime(START + 56_000); second = await run(); }
      return answer();
    };
    expect(await run()).toMatchObject({ published: 0 });
    expect(second).toMatchObject({ published: 1 });
    expect(listed()).toHaveLength(1);
    expect(state()).toMatchObject({ lockUntil: 0, written: [{ url: urlOf(0) }] });
  });

  it("starts no story without time for its page and its article", async () => {
    queue(0);
    expect(await run({ budgetMs: 9_500 })).toMatchObject({ published: 0, reads: 0 });
    expect(await run({ budgetMs: 10_500 })).toMatchObject({ published: 1 });
  });

  it("gives up inside its time budget when the AI never answers, and frees the lock", async () => {
    vi.useRealTimers();
    queue(0);
    ai.reply = () => new Promise(() => {});
    const started = Date.now();
    expect(await run({ budgetMs: 10_100 })).toMatchObject({ published: 0, drafts: 1 });
    expect(Date.now() - started).toBeLessThan(10_100);
    expect(state()).toMatchObject({ lockUntil: 0, written: [] });
    expect(listed()).toHaveLength(0);
  }, 12_000);

  it("delivers a saved article again without writing or counting it twice", async () => {
    queue(0, { article_slug: "saved-one", relevance: "relevant" });
    table("intel_articles").push({ slug: "saved-one", title: "Saved one", summary: "S", body: "Body.", category: "Ecosystem & Markets", verification: "Single source", impact: "Low", entities: [], sources: [{ name: "Crypto Compass", url: urlOf(0) }], status: "published", published_at: new Date(START - 5 * MIN).toISOString() });
    await setState(CRYPTO_KEY, { rev: "r", lockUntil: 0, failed: {}, written: [{ at: new Date(START).toISOString(), url: urlOf(0), title: title(0), headline: "Saved one" }] });
    expect(await run()).toMatchObject({ published: 1, recovered: true });
    expect(item(0)["status"]).toBe("used");
    expect(state()["written"]).toHaveLength(1);
    expect(ai.calls).toHaveLength(0);
  });

  it("marks an article that the repair step delivers as crypto too", async () => {
    table("intel_articles").push({ slug: "late", title: "Late one", summary: "", body: "Body.", sources: [{ name: "Crypto Compass", url: urlOf(9) }], status: "published", published_at: new Date(START).toISOString() });
    await backfillFeed();
    expect(listed()).toHaveLength(1);
  });
});

describe("what is written", () => {
  it("writes general crypto news from the full page, with its source and the crypto mark", async () => {
    queue(0);
    expect(await run()).toMatchObject({ published: 1 });
    expect(ai.calls[0]!.prompt).toContain(`Original article:\n${TEXT.trim()}`);
    expect(ai.calls[0]!.instructions).toContain("does not have to mention the Canton Network");
    expect(ai.calls[0]!.instructions).toContain("Never give trading advice or price predictions");
    expect(listed()[0]).toMatchObject({ source_type: "muse", published_at: new Date(START).toISOString(), meta: { generator: "infiniti", desk: "crypto", source_name: "Crypto Compass", source_url: urlOf(0) } });
    expect(table("feed_articles")[0]).toMatchObject({ status: "ok", article: { markdown: "A complete short report." } });
    expect(item(0)).toMatchObject({ status: "used", article_slug: table("intel_articles")[0]!["slug"] });
    expect(state()).toMatchObject({ lockUntil: 0, lastResult: { published: 1 } });
  });

  it("takes a story that names Canton first, otherwise the newest, and none older than a day", async () => {
    queue(0); queue(1); queue(2, { title: "Canton Network adds tokenized treasury settlement" }); queue(3, { published_at: new Date(START - 25 * HOUR).toISOString() });
    for (let i = 0; i < 3; i++) await run();
    expect(ai.calls.map((c) => c.prompt.match(/articles\/(\d)/)![1])).toEqual(["2", "0", "1"]);
    vi.setSystemTime(START + WINDOW_MS);
    expect(await run()).toMatchObject({ skipped: "nothing new" });
    expect(item(3)["status"]).toBe("new");
  });

  it("refuses price talk, trade calls, guides, lists, promotions and thin pages without an AI call", async () => {
    const low = ["Aster Price Prediction: Can Buybacks Help It Break Out", "Enter long BTC/USDT with 80% confidence", "How to Check Meme Coin Tokens Before Buying", "Top 5 Crypto Wallets This Winter", "Crypto Summit Moscow: Ticket Prices and Discount Offer"];
    low.forEach((t, i) => queue(i, { title: t }));
    queue(6, {}, page("A short text about the token. ".repeat(20)));
    expect(await run()).toMatchObject({ published: 0, reads: 1 });
    for (const i of [0, 1, 2, 3, 4, 6]) expect(item(i)).toMatchObject({ status: "rejected", relevance: "declined" });
    nothing();
  });

  it("gives an \"unrelated\" story one new try, and an \"unreadable\" one none", async () => {
    queue(0, { status: "rejected", relevance: "unreadable" }); queue(1, { status: "rejected", relevance: "unrelated" });
    ai.reply = () => answer({ relevant: false });
    expect(await run()).toMatchObject({ published: 0, drafts: 1, heldByReason: { "declined by the writer": 1 } });
    expect(pageReads.mock.calls.map(([u]) => u)).toEqual([urlOf(1)]);
    expect(item(1)).toMatchObject({ status: "rejected", relevance: "declined" });
    expect(await run()).toMatchObject({ skipped: "nothing new" });
  });

  it("tries one more story after a declined draft, never a third", async () => {
    for (let i = 0; i < 4; i++) queue(i);
    ai.reply = () => answer({ relevant: ai.calls.length > 1 });
    expect(await run()).toMatchObject({ published: 1, drafts: 2 });
    ai.reply = () => answer({ relevant: false });
    expect(await run()).toMatchObject({ published: 0, drafts: 2 });
  });
});

describe("pages that cannot be read", () => {
  it("moves on after one try and never writes from the feed summary", async () => {
    queue(0, { summary: "A long feed summary. ".repeat(60) }, status(403)); queue(1, {}, status(503)); queue(2);
    expect(await run()).toMatchObject({ published: 1, reads: 3, unreadable: 2 });
    expect(item(0)).toMatchObject({ status: "rejected", relevance: "unreadable" });
    expect(item(1)["status"]).toBe("new");
    expect(Object.keys(state()["failed"])).toEqual([urlOf(1)]);
    expect(ai.calls).toHaveLength(1);
    expect(ai.calls[0]!.prompt).toContain(urlOf(2));
  });

  it("stops after four pages, and a publisher's status never pauses the job", async () => {
    for (let i = 0; i < 6; i++) queue(i, {}, status([402, 403, 429, 404][i % 4]!));
    expect(await run()).toMatchObject({ published: 0, reads: MAX_PAGE_READS });
    expect(state()["pausedUntil"]).toBe(0);
    nothing();
  });

  it("waits an hour after a refused AI account and keeps the story", async () => {
    queue(0);
    ai.reply = () => { throw Object.assign(new Error("no credit"), { statusCode: 402 }); };
    await run();
    ai.reply = () => answer();
    expect(await run()).toMatchObject({ skipped: "paused" });
    vi.setSystemTime(START + HOUR + 1_000);
    expect(await run()).toMatchObject({ published: 1 });
  });
});

describe("never twice", () => {
  const published = (headline: string, source: string, hoursAgo = 1) => {
    const at = new Date(Date.now() - hoursAgo * HOUR).toISOString(), url = `https://canton.w3ai.io/feed/${hoursAgo}`;
    table("feed_articles").push({ url, status: "ok", article: { title: headline }, updated_at: at });
    table("feed_items").push({ id: "p", url, host: "canton.w3ai.io", title: headline, source_type: "muse", published_at: at, meta: { source_url: source } });
  };

  it("refuses a page another writer already published or lists as written", async () => {
    published("Something else entirely today", `${urlOf(0)}?utm_source=x`, 60);
    await setState("rewrite", { written: [{ at: new Date(START - HOUR).toISOString(), url: urlOf(1), host: "cryptocompass.com", title: "Other words here now" }] });
    table("feed_items").push({ id: "w", url: urlOf(2), host: "cryptocompass.com", title: "Web copy", source_type: "web", published_at: new Date(START - HOUR).toISOString(), meta: {} });
    table("feed_articles").push({ url: urlOf(2), status: "ok", article: { title: "Unlike the others" }, updated_at: new Date(START - 60 * HOUR).toISOString() });
    queue(0); queue(1); queue(2);
    expect(await run()).toMatchObject({ published: 0, reads: 0, heldByReason: { "source page already published": 3 } });
    nothing();
  });

  it("refuses an event any writer covered in the last 48 hours, and uses it again after that", async () => {
    published(title(0), "https://other.com/a", 47); queue(0);
    expect(await run()).toMatchObject({ published: 0, heldByReason: { "event already covered": 1 } });
    resetDb();
    published(title(0), "https://other.com/a", 49); queue(0);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it("refuses the same event under a second headline of its own source", async () => {
    queue(0); queue(1, { title: `${title(0)} again` });
    expect(await run()).toMatchObject({ published: 1 });
    expect(await run()).toMatchObject({ published: 0, heldByReason: { "event already covered": 1 } });
  });

  it("checks again with the finished headline, and against what appeared while it was writing", async () => {
    published("Hanoi hands first trading venue permission", "https://other.com/a"); queue(0);
    ai.reply = () => answer({ headline: "Hanoi hands first trading venue permission" });
    expect(await run()).toMatchObject({ published: 0, heldByReason: { "event already covered": 1 } });
    queue(1);
    ai.reply = () => { published("Unrelated words fill this line", urlOf(1), 0); return answer(); };
    expect(await run()).toMatchObject({ published: 0, heldByReason: { "source page already published": 1 } });
    expect(listed()).toHaveLength(0);
  });

  it("only waits for a page another job is writing right now", async () => {
    await setState("rewrite", { written: [{ at: new Date(START).toISOString(), url: urlOf(0), host: "cryptocompass.com", title: "Being written", pending: true }] });
    queue(0);
    expect(await run()).toMatchObject({ published: 0, heldByReason: { "being written by another job": 1 } });
    expect(item(0)["status"]).toBe("new");
  });

  it("shows the writer related headlines", async () => {
    published("Vietnam exchange receives official approval", "https://other.com/a"); queue(0);
    await run();
    expect(ai.calls[0]!.prompt).toContain("Already published:\n- Vietnam exchange receives official approval");
  });
});

describe("the Canton jobs", () => {
  const coindesk = () => {
    pages["https://coindesk.com/a"] = page(`Canton Network ${TEXT}`);
    table("intel_items").push({ id: "canton", source_id: "coindesk", url: "https://coindesk.com/a", title: "Canton Network validators approve upgrade", summary: "", published_at: new Date(START - HOUR).toISOString(), status: "new", relevance: null, article_slug: null, intel_sources: { name: "CoinDesk", priority: "P2", category: "publication" } });
  };

  it("leaves the shared limits, the writing clock and the 10-minute slot untouched", async () => {
    for (let i = 0; i < 5; i++) queue(i);
    coindesk();
    for (let i = 0; i < 4; i++) await run();
    expect(listed()).toHaveLength(4); // crypto has its own rolling-hour limit
    expect(table("feed_sync_state").map((r) => r["key"])).toEqual([CRYPTO_KEY]);
    expect(await runSignalPublish(request)).toMatchObject({ published: { type: "intel" }, aiCalls: 1 });
    expect(stateOf("intel-process")["written"]).toHaveLength(1);
    expect(state()["written"]).toHaveLength(4);
  });

  it("is not held back by full shared limits or the writing clock", async () => {
    const at = new Date(START - MIN).toISOString();
    await setState("rewrite", { written: [1, 2, 3, 4, 5].map((n) => ({ at, url: `https://a.com/${n}`, host: "cryptocompass.com", title: `Earlier ${n}` })) });
    await setState("write-clock:intel", { lastWriteAt: at });
    queue(0);
    expect(await run()).toMatchObject({ published: 1 });
  });

  it("the intel desk neither writes, refuses nor delivers this source's items", async () => {
    queue(0, { title: "Canton Network adds tokenized treasury settlement" }); queue(1); queue(2, { article_slug: "saved" });
    const before = JSON.stringify(table("intel_items"));
    expect(await processItems(request)).toMatchObject({ skipped: "nothing new" });
    expect(JSON.stringify(table("intel_items"))).toBe(before);
    coindesk();
    expect(await processItems(request)).toMatchObject({ published: 1, rejected: 0 });
    expect(JSON.stringify(table("intel_items").slice(0, 3))).toBe(before);
  });
});

describe("collecting", () => {
  it("keeps the whole digital-asset feed of this source and 30 rows of any other", async () => {
    const rss = (host: string) => `<rss><channel>${Array.from({ length: 45 }, (_, i) => `<item><title>${i === 0 ? "How to buy bitcoin safely" : `Bitcoin custody news number ${i}`}</title><link>https://${host}/articles/${i}</link><pubDate>${new Date(START - i * MIN).toUTCString()}</pubDate></item>`).join("")}</channel></rss>`;
    for (const [source_id, host] of [[CRYPTO_SOURCE, "cryptocompass.com"], ["coindesk", "coindesk.com"]] as const) {
      pages[`https://${host}/rss`] = () => new Response(rss(host));
      table("intel_endpoints").push({ id: host, source_id, url: `https://${host}/rss`, kind: "rss", interval_minutes: 30, enabled: true, verified: true, next_check_at: "2026-01-01T00:00:00Z", intel_sources: { priority: "P1", category: "publication" } });
    }
    await collect();
    const of = (id: string) => table("intel_items").filter((r) => r["source_id"] === id);
    expect(of(CRYPTO_SOURCE)).toHaveLength(44);
    expect(of("coindesk")).toHaveLength(30);
  });
});

describe("the posting job", () => {
  it("never posts a crypto article and still posts the others", async () => {
    vi.stubEnv("X_CONSUMER_KEY", "a"); vi.stubEnv("X_CONSUMER_SECRET", "a"); vi.stubEnv("X_ACCESS_TOKEN", "a"); vi.stubEnv("X_ACCESS_TOKEN_SECRET", "a");
    queue(0); await run();
    const cryptoTitle = listed()[0]!["title"];
    await runSocial(new Date(START + MIN), "x");
    expect(sent).toHaveLength(0);
    table("feed_items").push({ id: "c", url: "https://canton.w3ai.io/feed/c", title: "Canton Network adds a settlement bank", description: "A bank joined.", source_type: "muse", published_at: new Date(START).toISOString(), meta: { muse: true } });
    table("feed_articles").push({ url: "https://canton.w3ai.io/feed/c", status: "ok", article: { markdown: "Full text." } }); // only finished stories are posted
    pages["https://canton.w3ai.io/signals/canton-network-adds-a-settlement-bank"] = () => new Response("page");
    await runSocial(new Date(START + 2 * MIN), "x");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("Canton Network adds a settlement bank");
    expect(sent[0]).not.toContain(cryptoTitle);
  });
});

describe("the address", () => {
  type Handler = (ctx: { request: Request }) => Promise<Response>;
  const post = (headers: Record<string, string> = {}) => (Route.options as unknown as { server: { handlers: { POST: Handler } } }).server.handlers.POST({ request: new Request(request.url, { method: "POST", headers }) });

  it("runs only for the scheduler's credential", async () => {
    vi.stubEnv("LOVABLE_CRON_SECRET", "right");
    queue(0);
    expect((await post()).status).toBe(401);
    expect((await post({ authorization: "Bearer wrong" })).status).toBe(401);
    nothing();
    const ok = await post({ authorization: "Bearer right" });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ published: 1 });
  });
});
