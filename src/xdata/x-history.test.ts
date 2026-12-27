import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { memoryStateStore } from "@/lib/server/state-store.memory";
import { xBearer, startAuthorize, XSignInStorageError } from "@/research/x-oauth2.server";
import { claim, readXPosts, readXView, runXStep, LEDGER, META } from "./x-history.server";
import { BACKFILL_CAP, DAILY_POST_CAP, chunkKey, mergePost, parsePosts, stopReason, type XHistoryPost } from "./x-history";
import { headline } from "./x-insights";

const T0 = Date.parse("2026-12-27T12:00:00Z");
const idAt = (ms: number, n = 0) => ((BigInt(ms - 1288834974657) << 22n) + BigInt(n)).toString();
const tweet = (ms: number, n = 0, extra: Record<string, unknown> = {}) => ({ id: idAt(ms, n), text: `post ${n}`, created_at: new Date(ms).toISOString(), public_metrics: { like_count: 2, retweet_count: 1, reply_count: 0, quote_count: 0, bookmark_count: 1, impression_count: 100 }, ...extra });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const PROFILE = { data: { id: "42", username: "CantonSignals", name: "Canton Signals", public_metrics: { followers_count: 1000, following_count: 10, tweet_count: 450, listed_count: 3 } } };

type Route = (url: URL) => Response | Promise<Response>;
function xApi(route: Route, clock: { now: number }, stepMs = 0) {
  const urls: string[] = [];
  const f = (async (input: RequestInfo | URL) => { const u = new URL(String(input)); urls.push(u.pathname + u.search); clock.now += stepMs; return route(u); }) as typeof fetch;
  return { f, urls };
}

describe("X sign-in storage", () => {
  beforeEach(() => { process.env["CANTON_X_CLIENT_ID"] = "client"; });
  afterEach(() => { delete process.env["CANTON_X_CLIENT_ID"]; });
  const signedIn = { x_oauth2_cantonsignals: { access: "A1", refresh: "R1", expires: T0 + 3_600_000, username: "cantonsignals" } };
  const deps = (m: ReturnType<typeof memoryStateStore>, f: typeof fetch = (async () => { throw new Error("no network"); }) as typeof fetch) => ({ store: m.store, fetch: f, now: () => T0, sleep: async () => {} });

  it("a failed read is a storage error, never 'not signed in'", async () => {
    const m = memoryStateStore(signedIn); m.control.failReads = 2;
    await expect(xBearer("CantonSignals", deps(m))).rejects.toBeInstanceOf(XSignInStorageError);
    await expect(xBearer("CantonSignals", deps(memoryStateStore()))).rejects.toThrow("has not signed in");
  });
  it("retries a failed read once", async () => {
    const m = memoryStateStore(signedIn); m.control.failReads = 1;
    await expect(xBearer("CantonSignals", deps(m))).resolves.toBe("A1");
  });
  it("starting a sign-in never wipes the stored tokens, and writes nothing after a failed read", async () => {
    const m = memoryStateStore(signedIn); m.control.failReads = 2;
    await expect(startAuthorize("https://x/cb", "CantonSignals", deps(m))).rejects.toBeInstanceOf(XSignInStorageError);
    expect(m.peek("x_oauth2_cantonsignals")).toEqual(signedIn.x_oauth2_cantonsignals);
    expect(m.control.writes).toBe(0);
    await startAuthorize("https://x/cb", "CantonSignals", deps(m));
    expect(m.peek<Record<string, unknown>>("x_oauth2_cantonsignals")).toMatchObject({ access: "A1", refresh: "R1", pending: expect.any(Object) });
  });
  it("two refreshes at once both end up with the token the winner saved", async () => {
    const m = memoryStateStore({ x_oauth2_cantonsignals: { access: "OLD", refresh: "R1", expires: T0 - 1, username: "cantonsignals" } });
    let used = false;
    const f = (async () => {
      await new Promise((r) => setTimeout(r, 5));
      if (used) return new Response('{"error":"invalid_request"}', { status: 400 }); // a rotated refresh token works once
      used = true; return json({ access_token: "NEW", refresh_token: "R2", expires_in: 7200 });
    }) as typeof fetch;
    const [a, b] = await Promise.all([xBearer("CantonSignals", deps(m, f)), xBearer("CantonSignals", deps(m, f))]);
    expect([a, b]).toEqual(["NEW", "NEW"]);
    expect(m.peek("x_oauth2_cantonsignals")).toMatchObject({ access: "NEW", refresh: "R2" });
  });
});

describe("X Data run", () => {
  const setup = (route: Route, seed: Record<string, unknown> = {}, stepMs = 0) => {
    const clock = { now: T0 };
    const m = memoryStateStore(seed);
    const api = xApi(route, clock, stepMs);
    const deps = { store: m.store, fetch: api.f, bearer: async () => "TOKEN", now: () => clock.now };
    return { m, api, deps, clock };
  };
  const timeline = (pages: number, per = 100) => (u: URL) => {
    if (u.pathname === "/2/users/me") return json(PROFILE);
    const token = u.searchParams.get("pagination_token");
    const page = token ? Number(token.slice(1)) : 0;
    const data = Array.from({ length: Math.min(per, Number(u.searchParams.get("max_results"))) }, (_, i) => tweet(T0 - (page * per + i + 1) * 3_600_000, i));
    return json({ data, meta: page + 1 < pages ? { next_token: `p${page + 1}` } : {} });
  };

  it("reads only @CantonSignals, through its own sign-in", async () => {
    const { api, deps } = setup(timeline(1, 10));
    await runXStep({}, deps);
    expect(api.urls.length).toBeGreaterThan(0);
    for (const u of api.urls) expect(u).toMatch(/^\/2\/(users\/me|users\/42\/tweets|tweets)\?/);
    const src = readFileSync("src/xdata/x-data.server.ts", "utf8") + readFileSync("src/xdata/x-history.server.ts", "utf8");
    expect(src).not.toMatch(/infinitimarkets|infinitisignals|x_data_snapshot/);
  });

  it("back-fills page by page, resumes from the saved cursor and never starts over", async () => {
    const { api, deps, m } = setup(timeline(5), {}, 6_000);
    const first = await runXStep({ budgetMs: 20_000 }, deps);
    expect(first.backfillDone).toBe(false);
    const meta = m.peek<{ backfill: { next: string; read: number } }>(META)!;
    expect(meta.backfill.next).toMatch(/^p\d$/);
    const before = api.urls.length;
    await runXStep({ budgetMs: 60_000 }, deps);
    const resumed = api.urls.slice(before).find((u) => u.includes("/tweets?"))!;
    expect(new URL("https://x" + resumed).searchParams.get("pagination_token")).toBe(meta.backfill.next);
    expect(m.peek<{ backfill: { done: boolean; read: number } }>(META)!.backfill).toMatchObject({ done: true, read: 500 });
    expect(api.urls.filter((u) => u.includes("/tweets?") && !u.includes("pagination_token"))).toHaveLength(1);
  });

  it("stops the back-fill at its one-time cap", async () => {
    const { api, deps, m } = setup(timeline(10), { [LEDGER]: { day: "2026-12-27", reads: 0, users: 0, backfillReads: BACKFILL_CAP - 30 } });
    await runXStep({ budgetMs: 60_000 }, deps);
    const tweets = api.urls.filter((u) => u.includes("/tweets?"));
    expect(new URL("https://x" + tweets[0]).searchParams.get("max_results")).toBe("30");
    expect(m.peek<{ backfillReads: number }>(LEDGER)!.backfillReads).toBe(BACKFILL_CAP);
    expect(m.peek<{ backfill: { done: boolean } }>(META)!.backfill.done).toBe(true);
  });

  it("the daily ledger never grants more than the cap to parallel callers", async () => {
    const m = memoryStateStore();
    m.control.beforeGet = () => new Promise((r) => setTimeout(r, Math.random() * 3));
    const grants = await Promise.all(Array.from({ length: 12 }, () => claim(m.store, "daily", 50, T0)));
    const sum = grants.reduce((s, g) => s + g, 0);
    expect(sum).toBeLessThanOrEqual(DAILY_POST_CAP);
    expect(m.peek<{ reads: number }>(LEDGER)!.reads).toBe(sum);
  });

  it("falls back to public metrics when X refuses private ones, keeping earlier private values", async () => {
    const t = tweet(T0 - 3_600_000, 1);
    const stored: XHistoryPost = { ...parsePosts({ data: [t] }, "2026-12-26T00:00:00Z", false)[0]!, linkClicks: 5, profileClicks: 3, privateAt: "2026-12-26T00:00:00Z" };
    const seed = { [META]: { backfill: { done: false, next: null, read: 0, oldestAt: null } }, [chunkKey(t.created_at)]: [stored] };
    const { deps, m, api } = setup((u) => {
      if (u.pathname === "/2/users/me") return json(PROFILE);
      if (u.searchParams.get("tweet.fields")!.includes("non_public_metrics")) return json({ title: "Forbidden" }, 403);
      return json({ data: [{ ...t, public_metrics: { ...t.public_metrics, like_count: 9 } }] });
    }, seed);
    const r = await runXStep({}, deps);
    expect(api.urls.filter((u) => u.includes("/tweets?"))).toHaveLength(2);
    const saved = m.peek<XHistoryPost[]>(chunkKey(t.created_at))![0]!;
    expect(saved).toMatchObject({ likes: 9, linkClicks: 5, profileClicks: 3, privateAt: "2026-12-26T00:00:00Z" });
    expect(r.notes?.join(" ")).toMatch(/private metrics/);
  });

  it("stops at once on out-of-credit replies and keeps showing the last good data", async () => {
    const t = tweet(T0 - 3_600_000, 1);
    const stored = parsePosts({ data: [t] }, "2026-12-26T00:00:00Z", false);
    const seed = { [META]: { profile: { ...PROFILE.data, handle: "CantonSignals", fetchedAt: new Date(T0).toISOString() }, backfill: { done: true, next: null, read: 1, oldestAt: t.created_at }, newestId: t.id, lastRunAt: "2026-12-27T10:00:00Z" }, [chunkKey(t.created_at)]: stored };
    for (const [status, body, reason] of [[402, "{}", "credits are used up"], [429, "{}", "rate limit"], [403, '{"type":"https://api.x.com/2/problems/spend-cap-reached"}', "spend cap"]] as const) {
      const { deps, m, api } = setup(() => new Response(body, { status }), seed);
      const r = await runXStep({}, deps);
      expect(r.stopped).toMatch(reason);
      expect(api.urls).toHaveLength(1);
      expect(m.peek(chunkKey(t.created_at))).toEqual(stored);
      const view = await readXView(deps);
      expect(view.posts.map((p) => p.id)).toEqual([t.id]);
      expect(view.status.stopped?.reason).toMatch(reason);
      expect((await runXStep({}, deps)).skipped).toMatch(/paused/);
    }
    expect(stopReason(403, '{"type":"https://api.x.com/2/problems/usage-capped"}')).toMatch(/usage cap/);
  });

  it("serves the newest 200 posts with the account and pages the rest without overlap", async () => {
    const posts = parsePosts({ data: Array.from({ length: 450 }, (_, i) => tweet(T0 - (i + 1) * 3_600_000, i)) }, new Date(T0).toISOString(), false);
    const seed: Record<string, unknown> = { x_data_snapshot: { generatedAt: "x", accounts: [{ handle: "infinitimarkets" }, { handle: "CantonSignals" }, { handle: "infinitisignals" }] } };
    for (const p of posts) (seed[chunkKey(p.createdAt)] ??= [] as XHistoryPost[]) && (seed[chunkKey(p.createdAt)] as XHistoryPost[]).push(p);
    const { deps } = setup(() => json({}), seed);
    const view = await readXView(deps);
    expect(view.account).toBeNull(); // the old three-account snapshot is never read
    expect(view.posts).toHaveLength(200);
    expect(view.nextBefore).toBe(view.posts[199]!.id);
    const rest = await readXPosts(view.nextBefore, 1000, deps);
    expect(rest.posts).toHaveLength(250);
    expect(rest.nextBefore).toBeNull();
    expect(new Set([...view.posts, ...rest.posts].map((p) => p.id)).size).toBe(450);
  });

  it("refreshes at most every 30 minutes, forced at most every 5", async () => {
    const seed = { [META]: { profile: { ...PROFILE.data, handle: "CantonSignals", fetchedAt: new Date(T0 - 60_000).toISOString() }, backfill: { done: true, next: null, read: 0, oldestAt: null }, lastRunAt: new Date(T0 - 10 * 60_000).toISOString(), lastForcedAt: new Date(T0 - 2 * 60_000).toISOString() } };
    const { deps, api } = setup(() => json({}), seed);
    expect((await runXStep({}, deps)).skipped).toMatch(/30 minutes/);
    expect((await runXStep({ force: true }, deps)).skipped).toMatch(/5 minutes/);
    expect(api.urls).toHaveLength(0);
  });
});

describe("X post record", () => {
  it("marks reposts and keeps them out of engagement totals", () => {
    const posts = parsePosts({ data: [tweet(T0, 1), tweet(T0, 2, { referenced_tweets: [{ type: "retweeted", id: "1" }], public_metrics: { like_count: 500, retweet_count: 900, reply_count: 0, quote_count: 0, bookmark_count: 0, impression_count: 5 } })] }, "now", false);
    expect(posts.map((p) => p.kind)).toEqual(["post", "repost"]);
    const h = headline(posts);
    expect(h.posts).toBe(1); expect(h.reposts).toBe(1);
    expect(h.engagements.value).toBe(4);
  });
  it("a metric X did not return stays null, never zero", () => {
    const [p] = parsePosts({ data: [{ id: "5", text: "x", created_at: "2026-12-01T00:00:00Z" }] }, "now", true);
    expect(p).toMatchObject({ likes: null, impressions: null, linkClicks: null, privateAt: null });
    expect(headline([p!]).impressions).toEqual({ value: null, covered: 0 });
  });
  it("reads long-post text, links, hashtags, mentions and video quartiles", () => {
    const [p] = parsePosts({
      data: [{ id: "7", text: "short", note_tweet: { text: "the full long post" }, created_at: "2026-12-20T00:00:00Z", attachments: { media_keys: ["m1"] }, entities: { hashtags: [{ tag: "Canton" }], mentions: [{ username: "DAML" }], urls: [{ expanded_url: "https://example.com/a" }] }, non_public_metrics: { url_link_clicks: 4, user_profile_clicks: 2 } }],
      includes: { media: [{ media_key: "m1", type: "video", public_metrics: { view_count: 80 }, non_public_metrics: { playback_0_count: 50, playback_25_count: 30, playback_50_count: 20, playback_75_count: 10, playback_100_count: 5 } }] },
    }, "now", true);
    expect(p).toMatchObject({ text: "the full long post", hashtags: ["canton"], mentions: ["daml"], links: ["https://example.com/a"], linkClicks: 4, profileClicks: 2 });
    expect(p!.media[0]).toMatchObject({ type: "video", views: 80, quartiles: [50, 30, 20, 10, 5] });
  });
  it("merging a public-only read keeps private values from earlier", () => {
    const old = { ...parsePosts({ data: [tweet(T0, 1)] }, "a", false)[0]!, linkClicks: 7, privateAt: "a" };
    const next = parsePosts({ data: [tweet(T0, 1)] }, "b", false)[0]!;
    expect(mergePost(old, next)).toMatchObject({ linkClicks: 7, privateAt: "a", updatedAt: "b" });
  });
});
