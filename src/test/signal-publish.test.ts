/* One new visible signal per 10-minute slot, never a burst: the publishing step, the waiting list between
   collecting and publishing, and collecting that no longer publishes by itself. In-memory database only. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearWriteClock, memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

const ai = vi.hoisted(() => ({ prompts: [] as string[], reply: (_prompt: string): string => "", scrape: "", pending: null as Promise<string> | null, review: false }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/ai-gateway", () => ({ aiGateway: () => ({ apiKey: "test" }) }));
vi.mock("@/research/responses", () => ({
  RESEARCH_MODEL: "test-model",
  createResponsesCall: (_r: Request, _c: unknown, input: { content: string }[]) => { ai.prompts.push(input[0]!.content); return { result: { text: ai.pending ?? Promise.resolve(ai.reply(input[0]!.content)) } }; },
}));
vi.mock("@/research/article.server", () => ({
  scrapeArticle: async (url: string) => ({ title: "Scraped page", description: "", language: "en", sourceUrl: url, statusCode: 200, publishedTime: "", modifiedTime: "", author: "", markdown: ai.scrape, truncated: false }),
}));
vi.mock("@/intel/intel", async (original) => ({ ...(await original<typeof import("@/intel/intel")>()), needsReview: () => ai.review }));
vi.mock("@/research/feed.server", () => ({ scanCantonFeed: vi.fn(async () => ({ items: [{ url: "https://example.com/news/web-1", title: "A web story", description: "", host: "example.com", kind: "web", projectIds: [], age: "", favicon: "" }], meta: { nextCursor: 6, failed: 0 } })) }));
vi.mock("@/research/rss-sync.server", () => ({ syncRss: vi.fn(async () => 0) }));

import { RUN_BUDGET_MS, githubWaiting, hashId, runFeedSync } from "@/research/feed-sync.server";
import { museRows } from "@/research/muse-sync.server";
import { RUNS_KEPT, SLOT_MS, SLOT_PREFIX, recentPublishRuns, runSignalPublish, slotOf } from "@/research/signal-publish.server";
import { WAIT_MAX, WAIT_PREFIX, enqueueSignals, githubOrder, githubRank, isAutomated, releaseWaiting, waitingCount, type GithubEvent, type Waiting } from "@/research/signal-queue.server";

const START = Date.parse("2026-12-24T06:10:00Z"), HOUR = 3_600_000;
const request = new Request("https://canton-signals.lovable.app/api/public/signal-publish");
const owner = { login: "canton-network", projectIds: ["canton-network"] };
const TOPICS = ["validators approve upgrade", "treasury publishes audit", "wallet adds passkeys", "exchange lists futures", "bridge resumes transfers", "developers ship compiler"];
const headline = (i: number) => `Canton Network ${TOPICS[i % TOPICS.length]} alpha${i} bravo${i} charlie${i}`;
const sourceText = "Engineers shipped the change after months of testing across many clusters worldwide. ".repeat(14);
const REPORT = "An opening paragraph written independently for this test report.\n\n## Background\n\n" + "Independent sentences describe the event in new language for readers. ".repeat(8);
const pageReads = vi.fn();

/* ---- what can be waiting or queued ---- */
const push = (n: number, over: Partial<GithubEvent> = {}, ageMin = n): GithubEvent => ({ id: `e${n}`, type: "PushEvent", created_at: new Date(Date.now() - ageMin * 60_000).toISOString(), actor: { login: "alice" }, repo: { name: "canton-network/splice" }, payload: { ref: "refs/heads/main", size: 1, commits: [{ message: `change ${n}` }] }, ...over });
const release = (n: number, repo = "canton-network/splice"): GithubEvent => push(n, { type: "ReleaseEvent", repo: { name: repo }, actor: { login: "github-actions[bot]" }, payload: { release: { html_url: `https://github.com/${repo}/releases/v${n}`, tag_name: `v${n}` } } });
const pull = (n: number, action: "opened" | "merged", extra: Row = {}): GithubEvent => push(n, { type: "PullRequestEvent", payload: { action: action === "merged" ? "closed" : "opened", pull_request: { html_url: `https://github.com/canton-network/splice/pull/${n}`, title: `Improve sync ${n}`, merged: action === "merged", user: { login: "alice" }, head: { ref: "feature" }, ...extra } } });
const gh = (e: GithubEvent) => githubWaiting(e, owner)!;
const muse = (n: number, date = "2026-12-24T05:00:00Z"): Waiting => {
  const [r] = museRows({ items: [{ id: `m-${n}`, slug: `story-${n}`, url: `https://canton.w3ai.io/feed/story-${n}`, title: `Briefing ${n}`, content_text: `Body of briefing ${n}`, date_published: date }] }, hashId);
  return { kind: "muse", rank: 0, at: r!.item.published_at!, row: r!.item, article: r!.article };
};
function intelItem(i: number | string, over: Row = {}) {
  const source = { name: "Example", website: "https://example.com", priority: "P2", category: "publication", ...over["intel_sources"] };
  table("intel_items").push({ id: `item-${i}`, source_id: "coindesk", url: `https://example${i}.com/news/${i}`, title: headline(Number(i) || 0), summary: "", published_at: new Date(Date.now() - 60_000).toISOString(), status: "new", article_slug: null, ...over, intel_sources: source });
}
function feedItem(id: string, over: Row = {}) {
  const host = over["host"] ?? "example.com";
  table("feed_items").push({ id, url: `https://${host}/news/${id}`, host, title: "", description: "", project_ids: [], source_type: "web", published_at: new Date(Date.now() - 60_000).toISOString(), meta: {}, ...over });
}
const INTEL_OK = JSON.stringify({ items: [{ n: 1, relevant: true, category: "Canton Network", impact: "Low", entities: [], headline: "Fresh report from our desk today", summary: "A summary.", body: "A complete short report." }] });
const BRIEF_OK = [1, 2, 3].map((n) => `Our desk reports development number ${n} ||| A factual summary of the development, written for readers. ||| ${n}`).join("\n");
/** Each job gets the answer in its own format. */
const answers = (prompt: string) => (prompt.startsWith("Source title:") ? `# Desk report explains the news in our words\n${REPORT}` : prompt.includes("Cited links") ? INTEL_OK : BRIEF_OK);

const visible = () => table("feed_items").filter((r) => r["source_type"] === "github" || table("feed_articles").some((a) => a["url"] === r["url"] && a["status"] === "ok"));
const publish = (opts = {}) => runSignalPublish(request, opts) as Promise<Row>;
const nextSlot = () => { vi.setSystemTime(Date.now() + SLOT_MS); clearWriteClock(); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  resetDb();
  ai.prompts.length = 0; ai.scrape = sourceText; ai.pending = null; ai.review = false; ai.reply = answers;
  pageReads.mockReset().mockImplementation(async () => new Response(`<main><p>Canton Network ${sourceText}</p></main>`, { headers: { "content-type": "text/html" } }));
  vi.stubGlobal("fetch", pageReads);
  process.env["LOVABLE_API_KEY"] = "test-key"; process.env["GITHUB_API_KEY"] = "test-gh";
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("one signal per 10-minute slot", () => {
  it("publishes one signal for two calls in the same slot, also when they arrive together", async () => {
    await enqueueSignals(memoryDb, [gh(push(1)), gh(push(2, { repo: { name: "0xsend/nix-dpm" } })), gh(push(3, { repo: { name: "0xsend/homebrew-canton" } }))]);
    const [a, b] = await Promise.all([publish(), publish()]);
    expect([a, b].filter((r) => r["published"])).toHaveLength(1);
    expect([a, b].filter((r) => r["skipped"] === "slot already used")).toHaveLength(1);
    expect(await publish()).toEqual({ skipped: "slot already used", slot: slotOf(START) });
    expect(visible()).toHaveLength(1);
  });

  it("publishes again in the next slot, and a run that died does not block it", async () => {
    await enqueueSignals(memoryDb, [gh(push(1)), gh(push(2, { repo: { name: "0xsend/nix-dpm" } }))]);
    // A run that crashed left its slot claimed and unfinished.
    table("feed_sync_state").push({ key: SLOT_PREFIX + slotOf(START - SLOT_MS), value: { slot: slotOf(START - SLOT_MS), state: "running" } });
    expect(await publish()).toMatchObject({ published: { type: "github" } });
    nextSlot();
    expect(await publish()).toMatchObject({ published: { type: "github" } });
    expect(visible()).toHaveLength(2);
  });

  it("releases one item only on a first run with a large backlog", async () => {
    const backlog = [...Array.from({ length: 40 }, (_, n) => muse(n)), ...Array.from({ length: 500 }, (_, n) => gh(push(n, { repo: { name: n % 2 ? "0xsend/nix-dpm" : "canton-network/splice" } }, n % 600)))];
    await enqueueSignals(memoryDb, backlog);
    const waiting = await waitingCount(memoryDb);
    expect(waiting.muse + waiting.github).toBe(WAIT_MAX);
    expect(waiting.muse).toBe(40); // briefings outrank GitHub activity when the list is cut
    expect(await publish()).toMatchObject({ published: { type: "muse" } });
    expect(table("feed_items")).toHaveLength(1);
    expect(ai.prompts).toHaveLength(0);
  });

  it("records every run with its slot and what was published or why nothing was, and keeps the last 200", async () => {
    table("feed_sync_state").push({ key: SLOT_PREFIX + slotOf(START - (RUNS_KEPT + 5) * SLOT_MS), value: { slot: "old" } });
    expect(await publish()).toMatchObject({ slot: slotOf(START), published: null, reason: "nothing to publish", steps: { muse: "nothing waiting", github: "nothing waiting" } });
    await enqueueSignals(memoryDb, [gh(release(1))]);
    nextSlot();
    await publish();
    const runs = await recentPublishRuns();
    expect(runs.map((r) => r.slot)).toEqual([slotOf(START + SLOT_MS), slotOf(START)]);
    expect(runs[0]).toMatchObject({ state: "done", published: { type: "github", title: "canton-network/splice released v1", url: "https://github.com/canton-network/splice/releases/v1" } });
    expect(runs[1]).toMatchObject({ published: null, reason: "nothing to publish" });
  });
});

describe("the order of the publishing step", () => {
  const everything = async () => {
    await enqueueSignals(memoryDb, [muse(1), gh(release(1))]);
    intelItem(1);
    feedItem("a", { title: headline(2), host: "a.com" });
  };

  it("takes a waiting Muse briefing first, as the same row with its true date and no AI call", async () => {
    await everything();
    const briefing = muse(1);
    expect(await publish()).toMatchObject({ published: { type: "muse", title: "Briefing 1", url: "https://canton.w3ai.io/feed/story-1" }, aiCalls: 0 });
    expect(table("feed_items").find((r) => r["id"] === briefing.row.id)).toMatchObject({ source_type: "muse", published_at: "2026-12-24T05:00:00.000Z" });
    expect(table("feed_articles").find((r) => r["url"] === briefing.row.url)).toMatchObject({ status: "ok" });
    expect(table("intel_items")[0]!["status"]).toBe("new");
  });

  it("then the intel desk, then one article rewrite, then GitHub: one per slot, one AI call per run", async () => {
    await everything();
    const types: string[] = [];
    for (let i = 0; i < 4; i++) { const r = await publish(); types.push(r["published"]?.type); expect(r["aiCalls"]).toBeLessThanOrEqual(1); nextSlot(); }
    expect(types).toEqual(["muse", "intel", "article", "github"]);
    expect(ai.prompts).toHaveLength(2);
    expect(visible()).toHaveLength(4);
  });

  it("rewrites one story only and never repairs headlines", async () => {
    feedItem("a", { title: headline(1), host: "a.com" });
    feedItem("b", { title: headline(2), host: "b.com" });
    // A published outside story that still carries the publisher's headline: headline repair would send it to the AI.
    feedItem("old", { title: "Publisher headline kept as it was", host: "c.com", published_at: new Date(START - 400 * HOUR).toISOString() });
    table("feed_articles").push({ url: "https://c.com/news/old", status: "ok", attempts: 1, article: { markdown: REPORT, title: "Publisher headline kept as it was" } });
    expect(await publish()).toMatchObject({ published: { type: "article", title: "Desk report explains the news in our words" }, aiCalls: 1 });
    expect(table("feed_articles").filter((r) => r["status"] === "ok")).toHaveLength(2);
    nextSlot();
    await publish(); nextSlot();
    expect(await publish()).toMatchObject({ published: null });
    expect(ai.prompts.every((p) => p.startsWith("Source title:"))).toBe(true);
    expect(ai.prompts).toHaveLength(2);
    expect(table("feed_items").find((r) => r["id"] === "old")!["title"]).toBe("Publisher headline kept as it was");
  });

  it("builds a briefing when nothing else can be written", async () => {
    for (const n of [0, 1, 2]) {
      feedItem(`s${n}`, { title: headline(n), host: `h${n}.com`, project_ids: [`p${n}`] });
      table("feed_articles").push({ url: `https://h${n}.com/news/s${n}`, status: "ok", attempts: 1, article: { markdown: REPORT } });
    }
    await enqueueSignals(memoryDb, [gh(release(1))]);
    const result = await publish();
    expect(result).toMatchObject({ published: { type: "briefing", title: "Our desk reports development number 1" }, aiCalls: 1, steps: { muse: "nothing waiting", intel: "skipped: nothing new", article: "nothing to write", briefing: "published" } });
    expect(result["published"].url).toMatch(/^https:\/\/canton\.w3ai\.io\/feed\//);
    expect((await waitingCount(memoryDb)).github).toBe(1);
  });
});

describe("only a published article counts", () => {
  beforeEach(async () => {
    await enqueueSignals(memoryDb, [gh(release(1))]);
    intelItem(1);
    feedItem("a", { title: headline(2), host: "a.com" }); // a rewrite candidate that must not get a second AI call
  });
  const fellThrough = async (step: string) => {
    const result = await publish();
    expect(result).toMatchObject({ published: { type: "github" }, aiCalls: 1, steps: { intel: step, article: "skipped: one writing job per run", briefing: "skipped: one writing job per run", github: "published" } });
    expect(ai.prompts).toHaveLength(1);
    expect(visible()).toHaveLength(1);
  };

  it("falls through to GitHub when the article is held for review", async () => {
    ai.review = true;
    await fellThrough("written, held for review");
    expect(table("intel_articles")[0]).toMatchObject({ status: "review" });
  });

  it("falls through to GitHub when the writer declines the story", async () => {
    ai.reply = () => JSON.stringify({ items: [{ n: 1, relevant: false }] });
    await fellThrough("declined or refused");
    expect(table("intel_items")[0]!["status"]).toBe("rejected");
  });

  it("falls through to GitHub when the AI call fails", async () => {
    ai.reply = () => "not JSON";
    const result = await publish();
    expect(result).toMatchObject({ published: { type: "github" }, aiCalls: 1 });
    expect(result["steps"].intel).toMatch(/^error:/);
    expect(table("intel_articles")).toHaveLength(0);
  });

  it("falls through to GitHub with no AI call when the shared limits are reached", async () => {
    const written = [1, 2, 3, 4, 5].map((n) => ({ at: new Date(START - n * 60_000).toISOString(), url: `https://w${n}.com/1`, host: `w${n}.com`, title: `Earlier story ${n}` }));
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "briefing", value: { written } });
    expect(await publish()).toMatchObject({ published: { type: "github" }, aiCalls: 0 });
    expect(ai.prompts).toHaveLength(0);
    expect(pageReads).not.toHaveBeenCalled();
    expect(table("intel_items")[0]!["status"]).toBe("new"); // held back, not rejected
  });

  it("falls through to GitHub while a job waits for its 20-minute gap, and keeps the clock", async () => {
    await publish(); // intel writes now
    vi.setSystemTime(Date.now() + SLOT_MS); // the clocks are not cleared: 10 minutes later every job that wrote still waits
    intelItem(5);
    await enqueueSignals(memoryDb, [gh(release(2, "0xsend/nix-dpm"))]);
    const calls = ai.prompts.length;
    const result = await publish();
    expect(result["steps"].intel).toBe("waiting: interval");
    expect(ai.prompts.length - calls).toBeLessThanOrEqual(1); // the article job has its own clock
  });
});

describe("the run's time limit", () => {
  beforeEach(() => { vi.useRealTimers(); });

  it("ends itself, still publishes the GitHub fallback, and a late AI answer cannot add a second signal", async () => {
    await enqueueSignals(memoryDb, [gh(release(1))]);
    intelItem(1);
    let answer: (text: string) => void = () => {};
    ai.pending = new Promise<string>((resolve) => { answer = resolve; });
    const started = Date.now();
    const result = await publish({ budgetMs: 1_500, reserveMs: 500 });
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(result).toMatchObject({ published: { type: "github" }, aiCalls: 1 });
    expect(result["steps"].intel).toMatch(/^error: .*time limit/);
    // The answer arrives after the run has moved on: nothing is saved from it.
    answer(INTEL_OK);
    await new Promise((r) => setTimeout(r, 50));
    expect(table("intel_articles")).toHaveLength(0);
    expect(table("feed_items")).toHaveLength(1);
    expect(table("intel_items")[0]!["status"]).toBe("new");
  });

  it("closes a job that does not stop by itself, so it cannot publish afterwards", async () => {
    await enqueueSignals(memoryDb, [gh(release(1))]);
    intelItem(1);
    // The page read hangs far past the run: the job never reaches its own deadline check.
    let page: (r: Response) => void = () => {};
    pageReads.mockImplementation(() => new Promise<Response>((resolve) => { page = resolve; }));
    const result = await publish({ budgetMs: 1_200, reserveMs: 500 });
    expect(result).toMatchObject({ published: { type: "github" }, steps: { intel: "stopped: time limit" } });
    page(new Response(`<main><p>Canton Network ${sourceText}</p></main>`, { headers: { "content-type": "text/html" } }));
    await new Promise((r) => setTimeout(r, 100));
    expect(table("intel_articles")).toHaveLength(0);
    expect(table("feed_items")).toHaveLength(1);
  });
});

describe("GitHub choice", () => {
  it("releases before merged pull requests, then opened ones, then pushes; newest first inside a type", async () => {
    const repo = (n: number) => ({ repo: { name: ["canton-network/splice", "0xsend/nix-dpm", "0xsend/homebrew-canton", "agenticledger/ccview-mcp-http", "bcwresearch/canton-scan-tool"][n]! } });
    const events = [push(1, repo(0), 5), { ...pull(2, "opened"), ...repo(1) }, { ...pull(3, "merged"), ...repo(2) }, { ...release(4), ...repo(3), created_at: new Date(Date.now() - 90 * 60_000).toISOString() }, { ...release(5), ...repo(4), created_at: new Date(Date.now() - 10 * 60_000).toISOString() }];
    const waiting = events.map((e) => githubWaiting(e, owner)).filter((w): w is Waiting => !!w);
    expect(waiting).toHaveLength(events.length); // every repository here is a tracked Canton repository
    await enqueueSignals(memoryDb, waiting);
    const order: number[] = [];
    for (let i = 0; i < events.length; i++) { await releaseWaiting(memoryDb, "github"); order.push(table("feed_items").at(-1)!["id"]); }
    expect(order).toEqual([5, 4, 3, 2, 1].map((n) => hashId(`gh:e${n}`)));
    expect(await releaseWaiting(memoryDb, "github")).toBeNull();
  });

  it("skips bots, automated dependency updates and activity older than 24 hours", () => {
    expect(githubWaiting(push(1, { actor: { login: "dependabot[bot]" } }), owner)).toBeNull();
    expect(githubWaiting(pull(2, "opened", { user: { login: "renovate[bot]" } }), owner)).toBeNull();
    expect(githubWaiting(pull(3, "merged", { title: "Bump lodash from 4.17.20 to 4.17.21" }), owner)).toBeNull();
    expect(githubWaiting(pull(4, "merged", { title: "chore(deps): update dependency vite to v7" }), owner)).toBeNull();
    expect(githubWaiting(pull(5, "opened", { head: { ref: "dependabot/npm_and_yarn/vite-7.0.0" } }), owner)).toBeNull();
    expect(githubWaiting(push(6, {}, 25 * 60), owner)).toBeNull();
    expect(isAutomated(release(7))).toBe(false); // a release counts even when a build account published it
    expect(githubRank(push(8, { type: "IssuesEvent" }))).toBeNull();
    expect(githubWaiting(pull(9, "merged"), owner)).toMatchObject({ kind: "github", rank: 1, repo: "canton-network/splice" });
  });

  it("gives a repository one signal in 24 hours unless nothing else is waiting", async () => {
    await enqueueSignals(memoryDb, [gh(release(1)), gh(release(2)), gh(push(3, { repo: { name: "0xsend/nix-dpm" } }))]);
    const repos: string[] = [];
    for (let i = 0; i < 3; i++) { await releaseWaiting(memoryDb, "github"); repos.push(table("feed_items").at(-1)!["meta"].repo); }
    // The second splice release waits behind another repository's push, and is used once nothing else is left.
    expect(repos).toEqual(["canton-network/splice", "0xsend/nix-dpm", "canton-network/splice"]);
  });

  it("orders a repository that was just published behind the others", () => {
    const item = (key: string, repo: string, rank: number) => ({ key, state: "waiting", kind: "github" as const, rank, at: new Date(START - 60_000).toISOString(), repo, releasedAt: null });
    const released = [{ ...item("x", "a/a", 0), state: "released", releasedAt: new Date(START - HOUR).toISOString() }];
    expect(githubOrder([item("1", "a/a", 0), item("2", "b/b", 3)], released, START).map((w) => w.key)).toEqual(["2", "1"]);
    expect(githubOrder([item("1", "a/a", 0), item("2", "b/b", 3)], [{ ...released[0]!, releasedAt: new Date(START - 25 * HOUR).toISOString() }], START).map((w) => w.key)).toEqual(["1", "2"]);
  });

  it("never publishes activity that turned older than 24 hours while it waited", async () => {
    await enqueueSignals(memoryDb, [gh(push(1, {}, 23 * 60))]);
    vi.setSystemTime(START + 2 * HOUR);
    expect(await releaseWaiting(memoryDb, "github")).toBeNull();
    expect(table("feed_items")).toHaveLength(0);
    expect((await waitingCount(memoryDb)).github).toBe(0);
  });
});

describe("the waiting list", () => {
  it("skips what is already listed, already waiting and already released", async () => {
    table("feed_items").push({ ...gh(push(1)).row });
    expect(await enqueueSignals(memoryDb, [gh(push(1)), gh(push(2)), gh(push(2))])).toBe(1);
    expect(await enqueueSignals(memoryDb, [gh(push(2))])).toBe(0);
    expect(await releaseWaiting(memoryDb, "github")).toMatchObject({ type: "github" });
    expect(await enqueueSignals(memoryDb, [gh(push(2))])).toBe(0); // released: never queued again
    table("feed_items").pop(); // even if its listing were removed
    expect(await enqueueSignals(memoryDb, [gh(push(2))])).toBe(0);
    expect(table("feed_items")).toHaveLength(1);
  });

  it("does not list an item twice when it is already in the feed", async () => {
    await enqueueSignals(memoryDb, [gh(push(1)), muse(1)]);
    table("feed_items").push({ ...gh(push(1)).row }, { ...muse(1).row });
    expect(await releaseWaiting(memoryDb, "muse")).toBeNull();
    expect(await releaseWaiting(memoryDb, "github")).toBeNull();
    expect(table("feed_items")).toHaveLength(2);
    expect(table("feed_articles")).toHaveLength(0);
    expect(await waitingCount(memoryDb)).toEqual({ muse: 0, github: 0 });
  });

  it("neither loses nor duplicates an item when collecting and publishing overlap", async () => {
    const repos = ["canton-network/splice", "0xsend/nix-dpm", "0xsend/homebrew-canton"];
    const all = Array.from({ length: 30 }, (_, n) => gh(push(n, { repo: { name: repos[n % 3]! } })));
    const published: string[] = [];
    // Every round collects an overlapping window of events (as an hourly re-read does) while a release is in flight.
    for (let round = 0; round < 12; round++) {
      const window = all.slice(0, Math.min(all.length, 6 + round * 3));
      const [, out] = await Promise.all([enqueueSignals(memoryDb, window), releaseWaiting(memoryDb, "github"), enqueueSignals(memoryDb, window)]);
      if (out) published.push(out.url);
    }
    while (true) { const out = await releaseWaiting(memoryDb, "github"); if (!out) break; published.push(out.url); }
    const ids = table("feed_items").map((r) => r["id"]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(all.map((w) => w.row.id).sort());
    expect(published).toHaveLength(all.length);
    expect(table("feed_sync_state").filter((r) => String(r["key"]).startsWith(WAIT_PREFIX) && r["value"].state === "waiting")).toHaveLength(0);
  });
});

describe("collecting no longer publishes", () => {
  const museFeed = { items: [1, 2].map((n) => ({ id: `m-${n}`, slug: `story-${n}`, url: `https://canton.w3ai.io/feed/story-${n}`, title: `Briefing ${n}`, content_text: `Body ${n}`, date_published: "2026-12-24T05:00:00Z" })) };
  const network = (events: () => Promise<Response>) => vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("canton-infiniti-feed")) return new Response(JSON.stringify(museFeed));
    return events(); // every account answers with the same activity; an event is one signal whoever reported it
  });

  it("puts GitHub activity and Muse briefings on the waiting list and inserts neither into the feed", async () => {
    vi.stubGlobal("fetch", network(async () => new Response(JSON.stringify([release(1), pull(2, "merged"), push(3, { actor: { login: "dependabot[bot]" } })]))));
    const web = await runFeedSync() as Row, github = await runFeedSync() as Row; // the two phases alternate
    expect(web).toMatchObject({ muse: 2, web: 1 });
    expect(github).toMatchObject({ muse: 0, github: 2 });
    // Only the web row is stored, and it stays hidden: it has no finished article.
    expect(table("feed_items").map((r) => r["source_type"])).toEqual(["web"]);
    expect(table("feed_articles")).toHaveLength(0);
    expect(visible()).toHaveLength(0);
    expect(await waitingCount(memoryDb)).toEqual({ muse: 2, github: 2 });
    expect(Object.keys(stateOf("main")["ghSynced"]).length).toBeGreaterThan(0);
    // The publishing step then lists them, one per slot.
    const types: string[] = [];
    for (let i = 0; i < 5; i++) { types.push((await publish())["published"]?.type ?? "none"); nextSlot(); }
    expect(types).toEqual(["muse", "muse", "github", "github", "none"]);
    expect(table("feed_items").find((r) => r["id"] === hashId("gh:e1"))).toMatchObject({ source_type: "github", published_at: new Date(START - 60_000).toISOString() }); // its true original date, not the time it was listed;
  });

  it("still finishes inside its budget when GitHub does not answer", async () => {
    vi.useRealTimers();
    const hang = (_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => (String(input).includes("canton-infiniti-feed") ? Promise.resolve(new Response(JSON.stringify(museFeed))) : hang(input, init))));
    await memoryDb.from("feed_sync_state")["upsert"]({ key: "main", value: { phase: "web", rssAt: Date.now() } }); // next: the GitHub phase
    const started = Date.now();
    const report = await runFeedSync({ budgetMs: 2_000, readMs: 400, reserveMs: 700 }) as Row;
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(RUN_BUDGET_MS).toBeLessThan(25_000); // the host stops background work about 30 seconds after the answer
    expect(report).toMatchObject({ muse: 2, github: 0 });
    expect(stateOf("main")["lockUntil"]).toBe(0);
    expect(table("feed_items")).toHaveLength(0);
  }, 10_000);
});
