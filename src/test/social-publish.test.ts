/* The hourly social run: which story it picks, what it falls back to, and that nothing is posted without an open
   page. In-memory database, simulated pages and senders; nothing here can reach a social network. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryDb, resetDb, stateOf, table, tables, type Row } from "./memory-db";

const sent = vi.hoisted(() => ({ texts: [] as string[], fail: null as Error | null }));
vi.mock("@/integrations/supabase/client.server", async () => ({ supabaseAdmin: (await import("./memory-db")).memoryDb }));
vi.mock("@/lib/server/public-db", async () => ({ publicDb: () => memoryDb }));
vi.mock("@/lib/server/background", () => ({ runInBackground: (task: () => Promise<unknown>) => task() }));
vi.mock("@/research/social-x.server", () => ({ createXPublisher: () => ({ send: async (text: string) => { sent.texts.push(text); if (sent.fail) throw sent.fail; return "1"; } }) }));

import { articleUrl } from "@/lib/social-briefing";
import { previewSocial, runSocial } from "@/research/social.server";
import { Route as PublishRoute } from "@/routes/api/public/social-publish";
import { Route as RssRoute } from "@/routes/rss[.]xml";

const NOW = Date.parse("2026-12-29T11:00:03Z"), HOUR = 3600_000, DAY = 24 * HOUR;
const src = (id: string) => `https://src.example/${id}`;
const titleOf = (id: string) => `Bank ${id} joins Canton Network`;
/** A story `age` ms old. `body: false` leaves out its article. */
function story(id: string, age: number, over: Row & { body?: boolean; status?: string } = {}) {
  const { body = true, status = "ok", ...item } = over;
  const row = { id, url: src(id), title: titleOf(id), description: "The bank said it settles deposits for its clients.", source_type: "news", published_at: new Date(NOW - age).toISOString(), meta: {}, ...item };
  table("feed_items").push(row);
  if (body) table("feed_articles").push({ url: row.url, status, article: { markdown: "Full text." } });
}
const posted = (id: string, age: number, over: Row = {}) => table("social_posts").push({ id: `old-${id}`, channel: "x_canton", kind: "briefing", dedupe_key: `old-${id}`, item_urls: [src(id)], body: "", status: "sent", created_at: new Date(NOW - age).toISOString(), ...over });
const run = () => runSocial(new Date(NOW), "x_canton") as Promise<Row>;
const latest = () => table("social_posts").filter((r) => !String(r["id"]).startsWith("old-"));
const urls = () => latest().flatMap((r) => r["item_urls"] as string[]);
let dead: Record<string, number | "error">;
const pages = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  resetDb(); sent.texts = []; sent.fail = null; dead = {};
  pages.mockReset().mockImplementation(async (url: string) => {
    const answer = dead[url] ?? 200;
    if (answer === "error") throw new Error("connection reset");
    return new Response("page", { status: answer });
  });
  vi.stubGlobal("fetch", pages);
  vi.stubEnv("CANTON_X_CLIENT_ID", "test");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("the hourly X briefing queue", () => {
  it("posts the newest stories of the last 7 days that were never posted, also when nothing is new this hour", async () => {
    story("a", 2 * DAY); story("b", 5 * HOUR); story("c", 6 * DAY); story("d", HOUR);
    posted("d", 3 * DAY); // more than 24 hours ago: still never again
    await run();
    expect(urls()).toEqual([src("b"), src("a")]);
    expect(sent.texts[0]).not.toContain("From the archive");
  });
  it("recognises an earlier post by its headline, and counts a failed thread as carried", async () => {
    story("a", HOUR); story("b", 2 * HOUR); story("c", 3 * HOUR);
    posted("x", 3 * DAY, { body: `Canton Briefings >> Dec 26, 2026 · 6:00 AM EST\n\n1. ${titleOf("a")}\nhttps://canton.w3ai.io/signals/x` });
    posted("b", 2 * DAY, { status: "failed" });
    await run();
    expect(urls()).toEqual([src("c")]);
  });
  it("uses different :00 and :30 slots and never repeats the first thread's stories", async () => {
    ["a", "b", "c", "d"].forEach((id, i) => story(id, (i + 1) * HOUR));
    await run(); await run();
    expect(sent.texts).toHaveLength(1);
    await runSocial(new Date(NOW + 30 * 60_000), "x_canton");
    await runSocial(new Date(NOW + 30 * 60_000), "x_canton");
    expect(sent.texts).toHaveLength(2);
    const posts = latest();
    expect(posts.map((r) => r["dedupe_key"])).toEqual(["2026-12-29T11:00", "2026-12-29T11:30"]);
    const first = posts[0]!["item_urls"] as string[], second = posts[1]!["item_urls"] as string[];
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
    expect(second.filter((url) => first.includes(url))).toEqual([]);
  });
  it("keeps GitHub, crypto desk and trade stories out", async () => {
    story("a", HOUR, { source_type: "github" }); story("b", HOUR, { meta: { desk: "crypto" } }); story("c", HOUR, { title: "Canton Coin price surges" });
    expect((await run())["channels"].x_canton).toMatchObject({ sent: 0, source: "none" });
    expect(sent.texts).toHaveLength(0);
  });
  it("posts nothing when earlier posts cannot be read", async () => {
    story("a", HOUR);
    const from = memoryDb.from;
    vi.spyOn(memoryDb, "from").mockImplementation((name: string) => {
      const q = from(name);
      if (name === "social_posts") q["range"] = async () => ({ data: null, error: { message: "down" } });
      return q;
    });
    expect((await run())["channels"].x_canton.lastError).toMatch(/could not be read/);
    expect(sent.texts).toHaveLength(0);
  });
});

describe("only stories whose page opens", () => {
  it("skips a story without an article, with a failed one or with an empty one", async () => {
    story("a", HOUR, { body: false }); story("b", HOUR, { status: "failed" }); story("c", 2 * HOUR);
    story("d", HOUR); table("feed_articles").find((r) => r["url"] === src("d"))!["article"] = { markdown: "  " };
    await run();
    expect(urls()).toEqual([src("c")]);
  });
  it("skips a story whose address opens another row without an article", async () => {
    story("a", 9 * DAY, { title: "Bank Z joins Canton Network!", body: false }); // found first by the page
    story("z", HOUR, { title: "Bank Z joins Canton Network" }); story("c", 2 * HOUR);
    const result = await run();
    expect(urls()).toEqual([src("c")]);
    expect(result["channels"].x_canton.skipped).toEqual([expect.objectContaining({ reason: "no published article at this address" })]);
  });
  it.each([[404], [500], ["error" as const]])("moves on to the next story when the page answers %s", async (answer) => {
    story("a", HOUR); story("b", 2 * HOUR); story("c", 3 * HOUR);
    dead[articleUrl(titleOf("a"))] = answer;
    await run();
    expect(urls()).toEqual([src("b"), src("c")]);
  });
  it("posts nothing when no page answers, and stops checking after 12", async () => {
    for (let i = 0; i < 30; i++) { story(`n${i}`, HOUR + i); dead[articleUrl(titleOf(`n${i}`))] = 503; }
    await run();
    expect(sent.texts).toHaveLength(0);
    expect(pages).toHaveBeenCalledTimes(12);
  });
});

describe("the archive", () => {
  it("posts one older Canton story, labelled, when the queue is empty", async () => {
    story("new", DAY); posted("new", HOUR);
    story("a", 10 * DAY); story("b", 20 * DAY); story("c", 40 * DAY); story("e", 9 * DAY, { title: "Bank E joins Stellar" });
    posted("a", 5 * DAY);
    dead[articleUrl(titleOf("b"))] = 404;
    posted("c", 35 * DAY); // long enough ago to be used again
    const result = await run();
    expect(urls()).toEqual([src("c")]);
    expect(sent.texts[0]).toMatch(/^Canton Briefings >> From the archive · Dec 29, 2026/);
    expect(result["channels"].x_canton.source).toBe("archive");
  });
});

describe("Telegram", () => {
  it("keeps its past-hour briefing and never falls back to the archive", async () => {
    vi.stubEnv("TELEGRAM_API_KEY", "test");
    pages.mockImplementation(async (url: string) => (url.includes("connector-gateway") ? Response.json({ ok: true, result: { message_id: 1 } }) : new Response("page")));
    story("a", HOUR / 2); story("b", 5 * HOUR); story("c", DAY); story("d", 20 * DAY);
    await runSocial(new Date(NOW), "telegram");
    expect(latest().map((r) => [r["kind"], r["item_urls"]])).toEqual([["briefing", [src("a")]], ["signal", [src("b")]]]);
  });
});

describe("dry run", () => {
  const call = (body: string, query = "", auth = "Bearer cron") => (PublishRoute.options.server as unknown as { handlers: { POST: (a: { request: Request }) => Promise<Response> } })
    .handlers.POST({ request: new Request(`https://x.test/api/public/social-publish${query}`, { method: "POST", headers: { authorization: auth }, body }) });
  beforeEach(() => vi.stubEnv("LOVABLE_CRON_SECRET", "cron"));

  it("reports the next hour's post and changes nothing", async () => {
    story("a", HOUR);
    const before = JSON.stringify(tables);
    for (const response of [await call('{"dryRun":true}'), await call("{}", "?dryRun=1"), await call("", "?dryRun")]) {
      expect(await response.json()).toMatchObject({ dryRun: true, channel: "x_canton", slot: "2026-12-29T11:30", slotAlreadyClaimed: false, source: "queue", stories: [{ link: articleUrl(titleOf("a")) }] });
    }
    expect({ ...JSON.parse(before), social_posts: [], feed_sync_state: [] }).toEqual({ ...tables, social_posts: table("social_posts"), feed_sync_state: table("feed_sync_state") });
    expect(table("social_posts")).toHaveLength(0);
    expect(stateOf("social")).toEqual({});
    expect(sent.texts).toHaveLength(0);
    expect((await previewSocial()).posts[0]).toContain(titleOf("a"));
    expect((await previewSocial("x_canton", new Date(NOW + 30 * 60_000))).slot).toBe("2026-12-29T12:00");
  });
  it("needs the scheduler's key, and a broken request never posts", async () => {
    story("a", HOUR);
    expect((await call('{"dryRun":true}', "", "Bearer wrong")).status).toBe(401);
    expect((await call('{"dryRun":true')).status).toBe(400);
    expect((await call('{"dryRun":"yes"}')).status).toBe(400);
    expect(sent.texts).toHaveLength(0);
  });
});

describe("rss.xml", () => {
  const feed = async () => (await (RssRoute.options.server as unknown as { handlers: { GET: () => Promise<Response> } }).handlers.GET()).text();
  it("lists only stories whose page opens, still 50 of them", async () => {
    for (let i = 0; i < 160; i++) story(`n${i}`, HOUR + i * 1000, { body: i % 3 === 0 });
    story("0", 30 * DAY, { title: "Bank Zed joins", body: false }); story("zz", 60_000, { title: "Bank Zed joins!" });
    const xml = await feed();
    expect(xml.match(/<item>/g)).toHaveLength(50);
    expect(xml).toContain(articleUrl(titleOf("n0")));
    expect(xml).not.toContain(`${articleUrl(titleOf("n1"))}<`);
    expect(xml).not.toContain("bank-zed-joins");
  });
});
