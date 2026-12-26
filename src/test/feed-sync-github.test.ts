/* Collecting GitHub activity with room to finish: the run is given about 20 seconds after the scheduler is answered,
   reads six accounts at once, stops asking on a rate limit, counts an account as read only once its activity is saved
   and leaves its result in the `main` state row. In-memory database only. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, resetDb, stateOf, table, type Row } from "./memory-db";

vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/integrations/supabase/cron-auth", () => ({ authenticateCronRequest: async () => null }));
vi.mock("@/research/feed.server", () => ({ scanCantonFeed: vi.fn(async () => ({ items: [], meta: { nextCursor: 6, failed: 0 } })) }));
vi.mock("@/research/rss-sync.server", () => ({ syncRss: vi.fn(async () => 0) }));
const background = vi.hoisted(() => ({ tasks: [] as Promise<unknown>[] }));
vi.mock("@/lib/server/background", () => ({
  runInBackground: async (task: () => Promise<unknown>) => { background.tasks.push(task()); return { background: true }; },
}));

import { GITHUB_OWNERS_PER_RUN, GITHUB_READ_MS, QUEUE_SAVE_MS, RUN_BUDGET_MS, RUN_LOCK_MS, isRateLimit, readGithubEvents, runFeedSync } from "@/research/feed-sync.server";
import { scanCantonFeed } from "@/research/feed.server";
import { WAIT_PREFIX } from "@/research/signal-queue.server";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const release = (n: number) => ({ id: `e${n}`, type: "ReleaseEvent", created_at: new Date(Date.now() - 60_000).toISOString(), actor: { login: "alice" }, repo: { name: "canton-network/splice" }, payload: { release: { html_url: `https://github.com/canton-network/splice/releases/v${n}`, tag_name: `v${n}` } } });
/** GitHub answers through `events`; the Muse feed is empty. */
const network = (events: (url: string, init?: RequestInit) => Promise<Response>) => vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => (String(input).includes("canton-infiniti-feed") ? new Response(JSON.stringify({ items: [] })) : events(String(input), init)));
const hang = (_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("timed out"), { name: "TimeoutError" }))));
const githubPhaseNext = () => memoryDb.from("feed_sync_state")["upsert"]({ key: "main", value: { phase: "web", rssAt: Date.now() } });
const waiting = () => table("feed_sync_state").filter((r) => String(r["key"]).startsWith(WAIT_PREFIX));
const report = () => stateOf("main")["lastReport"] as Row;

beforeEach(() => { resetDb(); background.tasks.length = 0; process.env["LOVABLE_API_KEY"] = "test-key"; process.env["GITHUB_API_KEY"] = "test-gh"; });
afterEach(() => { vi.unstubAllGlobals(); });

describe("time given to a collecting run", () => {
  it("fits inside the host's background allowance, keeps the lock longer than the run and always reserves the save", () => {
    expect(RUN_BUDGET_MS).toBe(20_000);
    expect(RUN_BUDGET_MS).toBeLessThan(25_000); // background work is stopped about 30 seconds after the answer
    expect(RUN_LOCK_MS).toBeGreaterThan(RUN_BUDGET_MS);
    expect(GITHUB_READ_MS).toBe(5_000);
    expect(QUEUE_SAVE_MS).toBeGreaterThanOrEqual(3_000);
    expect(RUN_BUDGET_MS - QUEUE_SAVE_MS).toBeGreaterThan(2 * GITHUB_READ_MS);
    expect(GITHUB_OWNERS_PER_RUN).toBe(40);
  });

  it("answers the scheduler at once and finishes the run afterwards", async () => {
    let finish: (() => void) | undefined;
    vi.stubGlobal("fetch", network(() => new Promise((resolve) => { finish = () => resolve(new Response("[]")); })));
    await githubPhaseNext();
    const { Route } = await import("@/routes/api/public/feed-sync");
    const handlers = (Route.options as unknown as { server: { handlers: { POST: (ctx: { request: Request }) => Promise<Response> } } }).server.handlers;
    const answer = await handlers.POST({ request: new Request("https://example.com/api/public/feed-sync", { method: "POST" }) });
    expect(await answer.json()).toEqual({ background: true });
    expect(stateOf("main")["lastReport"]).toBeUndefined(); // still reading
    vi.stubGlobal("fetch", network(async () => new Response("[]")));
    finish?.();
    await Promise.all(background.tasks);
    expect(report()).toMatchObject({ phase: "github" });
    expect(stateOf("main")["lockUntil"]).toBe(0);
  });
});

describe("reading GitHub accounts", () => {
  it("reads all 40 due accounts, six at once, when each read is slower than the old run allowed in total", async () => {
    let open = 0, most = 0;
    vi.stubGlobal("fetch", network(async () => { most = Math.max(most, ++open); await sleep(40); open--; return new Response(JSON.stringify([release(1)])); }));
    await githubPhaseNext();
    const out = await runFeedSync({ budgetMs: 4_000, readMs: 1_000, reserveMs: 1_000 }) as Row;
    expect(out).toMatchObject({ owners: 40, errors: 0, github: 1 });
    expect(most).toBe(6);
    expect(Object.keys(stateOf("main")["ghSynced"])).toHaveLength(40);
    expect(report()).toMatchObject({ phase: "github", due: 40, owners: 40, github: 1, errors: 0, failures: {}, rateLimited: false });
    expect(report()["ms"]).toBeGreaterThan(0);
    expect(table("feed_items")).toHaveLength(0); // waiting list only
    expect(waiting()).toHaveLength(1);
  });

  it("stops asking after a rate limit and leaves the unread accounts due", async () => {
    const calls = vi.fn(async () => new Response(JSON.stringify({ message: "API rate limit exceeded" }), { status: 403, headers: { "x-ratelimit-remaining": "0" } }));
    vi.stubGlobal("fetch", network(calls));
    await githubPhaseNext();
    const out = await runFeedSync({ budgetMs: 4_000, readMs: 1_000, reserveMs: 1_000 }) as Row;
    expect(calls.mock.calls.length).toBeLessThanOrEqual(6); // only the reads already under way
    expect(out).toMatchObject({ owners: 0, github: 0 });
    expect(report()).toMatchObject({ rateLimited: true, due: 40 });
    expect(report()["failures"]["rate-limit"]).toBe(calls.mock.calls.length);
    expect(Object.keys(stateOf("main")["ghSynced"] ?? {})).toHaveLength(0);
  });

  it("counts failures by kind and marks only the accounts that were read", async () => {
    let n = 0;
    vi.stubGlobal("fetch", network((url, init) => { n++; return n % 4 === 1 ? Promise.resolve(new Response("bad gateway", { status: 502 })) : n % 4 === 2 ? hang(url, init) : Promise.resolve(new Response("[]")); }));
    await githubPhaseNext();
    const out = await runFeedSync({ budgetMs: 6_000, readMs: 150, reserveMs: 1_000 }) as Row;
    const { failures } = report();
    expect(failures["502"]).toBe(10);
    expect(failures["timeout"]).toBe(10);
    expect(out).toMatchObject({ owners: 20, errors: 20 });
    expect(Object.keys(stateOf("main")["ghSynced"])).toHaveLength(20);
  }, 10_000);

  it("ends its reads before the time kept for the save when GitHub does not answer", async () => {
    vi.stubGlobal("fetch", network(hang));
    await githubPhaseNext();
    const started = Date.now();
    const out = await runFeedSync({ budgetMs: 1_500, readMs: 300, reserveMs: 600 }) as Row;
    expect(Date.now() - started).toBeLessThan(1_500);
    expect(out).toMatchObject({ owners: 0, github: 0 });
    expect(report()["failures"]["timeout"]).toBeGreaterThan(0);
    expect(report()["failures"]["timeout"]).toBe(out["errors"]);
    expect(stateOf("main")["lockUntil"]).toBe(0);
  }, 10_000);

  it("does not count accounts as read when the waiting list cannot be saved, and records why", async () => {
    vi.stubGlobal("fetch", network(async () => new Response(JSON.stringify([release(1)]))));
    await githubPhaseNext();
    const from = memoryDb.from.bind(memoryDb);
    const spy = vi.spyOn(memoryDb, "from").mockImplementation((name: string) => {
      const q = from(name);
      if (name !== "feed_sync_state") return q;
      const upsert = q["upsert"];
      q["upsert"] = (value: Row | Row[], o?: Row) => (Array.isArray(value) ? { error: { message: "database unavailable" } } : upsert(value, o));
      return q;
    });
    await expect(runFeedSync({ budgetMs: 4_000, readMs: 1_000, reserveMs: 1_000 })).rejects.toThrow("Waiting list save failed");
    spy.mockRestore();
    expect(Object.keys(stateOf("main")["ghSynced"] ?? {})).toHaveLength(0);
    expect(report()["error"]).toContain("Waiting list save failed");
    expect(stateOf("main")["lockUntil"]).toBe(0);
  });

  it("keeps the website and GitHub phases alternating", async () => {
    vi.stubGlobal("fetch", network(async () => new Response("[]")));
    const phases: string[] = [];
    for (let i = 0; i < 4; i++) { await runFeedSync({ budgetMs: 4_000, readMs: 1_000, reserveMs: 1_000 }); phases.push(report()["phase"]); }
    expect(phases).toEqual(["web", "github", "web", "github"]);
    expect(scanCantonFeed).toHaveBeenCalledTimes(2);
  });
});

describe("one account's read", () => {
  it("tells a rate limit from an ordinary refusal", () => {
    expect(isRateLimit(429, new Headers(), "")).toBe(true);
    expect(isRateLimit(403, new Headers({ "x-ratelimit-remaining": "0" }), "")).toBe(true);
    expect(isRateLimit(403, new Headers({ "retry-after": "60" }), "")).toBe(true);
    expect(isRateLimit(403, new Headers(), "You have exceeded a secondary rate limit")).toBe(true);
    expect(isRateLimit(403, new Headers({ "x-ratelimit-remaining": "4986" }), "the organization has enabled OAuth App access restrictions")).toBe(false);
    expect(isRateLimit(502, new Headers(), "")).toBe(false);
  });

  it("falls back to the personal address after a 404 and reports a timeout as a timeout", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => { seen.push(String(input)); return seen.length === 1 ? new Response("{}", { status: 404 }) : new Response("[]"); }));
    expect(await readGithubEvents("alice")).toEqual({ events: [] });
    expect(seen.map((u) => u.split("/github/")[1]!.split("?")[0])).toEqual(["orgs/alice/events", "users/alice/events/public"]);
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL, init?: RequestInit) => hang(String(input), init)));
    expect(await readGithubEvents("alice", 50)).toEqual({ fail: "timeout" });
  });
});
