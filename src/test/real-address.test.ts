import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNotFound } from "@tanstack/react-router";

const mocks = vi.hoisted(() => ({ research: vi.fn(), page: vi.fn(), project: vi.fn(), seo: vi.fn(), researchSeo: vi.fn(), story: vi.fn(), article: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/real-address/address.functions", () => ({ checkResearchAddress: mocks.research, checkPageAddress: mocks.page, checkWebsiteProject: mocks.project }));
vi.mock("@/lib/project-seo/project-seo.functions", () => ({ getProjectSeo: mocks.seo }));
vi.mock("@/lib/research-seo.functions", () => ({ getResearchSeo: mocks.researchSeo }));
vi.mock("@/lib/intel-article.functions", () => ({ getIntelStoryBySlug: mocks.story, getIntelArticle: mocks.article }));
vi.mock("@/lib/server/public-db", () => ({ publicDb: mocks.db }));
vi.mock("@/components/dashboard/AppShell", () => ({ AppShell: () => null }));
vi.mock("@/intelligence-app/IntelStory", () => ({ IntelStory: () => null }));
vi.mock("@/components/site/SiteLayout", () => ({ SiteLayout: () => null, meta: () => ({}) }));

import { DECK_SLUGS, WHITEPAPER_SLUGS, catchAllPlan } from "@/lib/real-address/catch-all";
import { developerStatus, pageStatus, readDeveloperShard, researchStatus, websiteProjectStatus, withLimit, type AddressStatus } from "@/lib/real-address/lookup.server";
import { findIntelStory } from "@/lib/server/intel-story.server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEV_SHARDS, shardOf } from "@/developers/data";
import { PRICED_ASSETS } from "@/research/cip-basket";
import { TABS } from "@/sip/media-tabs";
import { SITEMAP_PAGE_PATHS, pageSitemapEntries } from "@/lib/sitemap-content";
import { SITE_EXTRA_PAGE_ENTRIES } from "@/site/sitemap-site";
import { SNAP } from "@/intelligence-app/shared";
import { feedSlug } from "@/lib/feed-slug";
import { Route as CatchAll } from "@/routes/_dashboard.$";
import { Route as Dashboard } from "@/routes/_dashboard";
import { Route as WebsiteProject } from "@/routes/projects.$slug";
import { Route as IntelStoryRoute } from "@/routes/_dashboard.intelligence.$slug";

type Report = { id: string; file?: string };
const json = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
const catalogue = (name: string) => json<Report[]>(`public/canton/research/${name}.json`);
const researchDeps = {
  catalogues: async () => ["deepdives-2026", "validators-2026", "rwa-2026", "core-2026", "library-2026"].map(catalogue),
  editorial: async () => catalogue("editorial-2026"),
};
const shardFile = async (n: number) => json<Record<string, unknown>>(`public/canton/data/developers/d/${n}.json`);
const realDeveloper = (json<{ devs: unknown[][] }>("public/canton/data/developers/index.json").devs[0]?.[0] ?? "") as string;
const realReport = catalogue("core-2026")[0]?.id ?? "";
const realAsset = PRICED_ASSETS[0]?.id ?? "";
const thrown = async (run: Promise<unknown>) => run.then(() => null, (e: unknown) => e);
const slow = <T,>(value: T, ms: number) => new Promise<T>((done) => setTimeout(() => done(value), ms));

type Loader = (a: { params: Record<string, string>; location: { pathname: string } }) => Promise<unknown>;
const run = (route: { options: { loader?: unknown } }, pathname: string, params: Record<string, string> = {}) =>
  (route.options.loader as Loader)({ params, location: { pathname } });
const catchAll = (splat: string) => run(CatchAll, "/" + splat, { _splat: splat });
const dashboard = (pathname: string) => run(Dashboard, pathname);
const project = (slug: string) => run(WebsiteProject, "/projects/" + slug, { slug });
const intel = (slug: string) => run(IntelStoryRoute, "/intelligence/" + slug, { slug });

describe("sub-addresses of the dashboard catch-all", () => {
  it("keeps the addresses the dashboard opens", () => {
    for (const real of ["", "validators", "github/", "registry/acme", "repo/canton-network/wallet", "whitepaper", "whitepaper/anything",
      "whitepapers/canton-index-protocol", "whitepapers/canton-index-protocol/", "whitepapers/canton-index-protocol/deck", "whitepapers/canton-issued-carbon-credits/deck/3"]) {
      expect(catchAllPlan(real), real).toEqual({ kind: "ok" });
    }
    expect(catchAllPlan("research/some-report")).toEqual({ kind: "research", id: "some-report" });
  });
  it("refuses extra segments, made-up papers and every /sip-... address", () => {
    for (const fake of ["registry/acme/extra", "signals/a-story/extra", "validators/zz", "github/zz", "calendar/zz", "network/zz", "analytics/zz", "index/zz",
      "developers/someone/extra", "cip-media/all/extra", "research/some-report/extra", "whitepapers/zz-none", "whitepapers/canton-index-protocol/extra",
      "whitepapers/zz-none/deck", "whitepapers/canton-index-protocol/deck/zz", "whitepapers/canton-index-protocol/deck/3/extra",
      "repo", "repo/only-owner", "repo/a/b/c", "sip-filings", "sip-zz", "sip-ledger/x"]) {
      expect(catchAllPlan(fake), fake).toEqual({ kind: "missing" });
    }
  });
  it("uses the same paper and deck lists as the static dashboard", () => {
    const app = readFileSync("public/canton/app.js", "utf8");
    const line = app.split("\n").find((l) => l.startsWith("const WHITEPAPERS = ")) ?? "";
    const fromApp = [...line.matchAll(/slug: (?:'([a-z0-9-]+)'|WP_SLUG)/g)].map((m) => m[1] ?? /const WP_SLUG = '([a-z0-9-]+)'/.exec(app)?.[1]);
    expect(fromApp.length).toBeGreaterThan(0);
    expect([...WHITEPAPER_SLUGS].sort()).toEqual([...fromApp].sort());
    const reader = readFileSync("public/canton/whitepaper.js", "utf8");
    for (const slug of WHITEPAPER_SLUGS) expect(reader).toContain(`'${slug}': { src:`);
    const deck = readFileSync("public/canton/deck.js", "utf8");
    const decks = [...deck.matchAll(/^ {4}'([a-z0-9-]+)': \{$/gm)].map((m) => m[1]);
    expect([...DECK_SLUGS].sort()).toEqual([...decks].sort());
  });
});

describe("research reports", () => {
  it("a real report is ok and a made-up one is missing", async () => {
    expect(realReport).not.toBe("");
    expect(await researchStatus(realReport, researchDeps)).toBe("ok");
    expect(await researchStatus("zz-none", researchDeps)).toBe("missing");
    expect(await researchStatus(realReport.toUpperCase(), researchDeps)).toBe("missing");
  });
  it("an editorial report published by the data export is never missing", async () => {
    expect(await researchStatus(catalogue("editorial-2026")[0]?.id ?? "", researchDeps)).toBe("ok");
  });
  it("a failed, unreadable or slow catalogue read is an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await researchStatus("zz-none", { ...researchDeps, catalogues: async () => { throw new Error("down"); } })).toBe("error");
    expect(await researchStatus("zz-none", { ...researchDeps, editorial: async () => { throw new Error("down"); } })).toBe("error");
    expect(await researchStatus("zz-none", { ...researchDeps, catalogues: async () => [null as unknown as Report[]] })).toBe("error");
    expect(await withLimit(() => slow<AddressStatus>("missing", 200), 10)).toBe("error");
    expect(await withLimit(async () => { throw new Error("down"); }, 50)).toBe("error");
    expect(await withLimit(async () => "missing", 50)).toBe("missing");
  });
});

describe("developer profiles", () => {
  it("a real profile is ok and a made-up one is missing", async () => {
    expect(realDeveloper).not.toBe("");
    expect(await developerStatus(realDeveloper, shardFile)).toBe("ok");
    expect(await developerStatus("zz-none-zz", shardFile)).toBe("missing");
  });
  it("reads the shard the page reads", async () => {
    const asked: number[] = [];
    await developerStatus(realDeveloper, async (n) => { asked.push(n); return {}; });
    expect(asked).toEqual([shardOf(realDeveloper, DEV_SHARDS)]);
  });
  it("an unreadable shard is an error, never missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await developerStatus("zz-none-zz", async () => null)).toBe("error");
    expect(await developerStatus("zz-none-zz", async () => { throw new Error("down"); })).toBe("error");
    expect(await developerStatus("constructor", async () => ({}))).toBe("ok");
  });
  it("a shard file that is absent or not JSON cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not found", { status: 404 })));
    expect(await readDeveloperShard("https://example.com", 1)).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
    expect(await readDeveloperShard("https://example.com", 1)).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<!doctype html>", { status: 200 })));
    expect(await thrown(readDeveloperShard("https://example.com", 1))).toBeInstanceOf(Error);
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"a":{}}', { status: 200 })));
    expect(await readDeveloperShard("https://example.com", 1)).toEqual({ a: {} });
    vi.unstubAllGlobals();
  });
});

describe("asset, media channel and developer addresses", () => {
  const developer = vi.fn(async (): Promise<AddressStatus> => "missing");
  beforeEach(() => developer.mockClear());
  it("a real constituent is ok and a made-up one is missing", async () => {
    expect(await pageStatus(`/asset/${realAsset}`, developer)).toBe("ok");
    expect(await pageStatus("/asset/zz-none", developer)).toBe("missing");
  });
  it("a real channel is ok in every spelling the page accepts, and a made-up one is missing", async () => {
    const key = TABS.find((t) => t.key.includes("_"))?.key ?? "";
    expect(key).not.toBe("");
    for (const spelling of [key, key.replace(/_/g, "-"), key.toUpperCase(), "all"]) expect(await pageStatus(`/cip-media/${spelling}`, developer), spelling).toBe("ok");
    expect(await pageStatus("/cip-media/zz", developer)).toBe("missing");
  });
  it("hands developer ids to the developer lookup, decoded", async () => {
    expect(await pageStatus("/developers/gh-some%20one/", developer)).toBe("missing");
    expect(developer).toHaveBeenCalledWith("gh-some one");
  });
  it("leaves other pages, list pages and ids that cannot be decoded alone", async () => {
    for (const path of ["/", "/asset", "/developers", "/cip-media/", "/validators/zz", "/asset/a/b", "/asset/%E0%A4%A"]) expect(await pageStatus(path, developer), path).toBe("ok");
    expect(developer).not.toHaveBeenCalled();
  });
});

describe("website project pages", () => {
  const db = (answer: { data: unknown; error: unknown }) => ({ from: () => {
    const chain: Record<string, unknown> = {};
    for (const k of ["select", "eq", "limit"]) chain[k] = () => chain;
    chain["abortSignal"] = () => Promise.resolve(answer);
    return chain;
  } });
  it("a real project is ok, a made-up one missing and a failed read an error", async () => {
    mocks.db.mockReturnValue(db({ data: [{ slug: "acme" }], error: null }));
    expect(await websiteProjectStatus("acme")).toBe("ok");
    mocks.db.mockReturnValue(db({ data: [], error: null }));
    expect(await websiteProjectStatus("zz-none")).toBe("missing");
    mocks.db.mockReturnValue(db({ data: null, error: { message: "timeout" } }));
    expect(await websiteProjectStatus("acme")).toBe("error");
  });
});

describe("Intelligence story lookup", () => {
  type Answer = { data: unknown; error: unknown };
  const ROW = { id: "1", url: "https://example.com/a", title: "A new story", description: null, host: "example.com", source_type: "search", published_at: null, fetched_at: null, meta: {} };
  // search: the narrowed title search; scan: the page scan that follows a miss; article: the stored rewrite.
  const client = (search: Answer, scan: Answer, article: Answer) => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "ilike", "order", "filter", "eq"]) chain[k] = () => chain;
      chain["limit"] = () => Promise.resolve(search);
      chain["range"] = () => Promise.resolve(scan);
      chain["maybeSingle"] = () => Promise.resolve({ data: ROW, error: null });
      return chain;
    },
    rpc: () => Promise.resolve(article),
  }) as unknown as SupabaseClient;
  const none: Answer = { data: [], error: null }, down: Answer = { data: null, error: { message: "connection reset" } };
  const body: Answer = { data: { markdown: "x".repeat(2000), status: "ready" }, error: null };

  it("is missing only when every read worked and found nothing", async () => {
    expect(await findIntelStory(client(none, none, body), "zz-none")).toEqual({ story: null, article: null, missing: true });
  });
  it("a failed search or scan is not missing", async () => {
    expect(await findIntelStory(client(none, down, body), "zz-none")).toBeNull();
    expect(await findIntelStory(client(down, down, body), "zz-none")).toBeNull();
  });
  it("a failed article read is not missing, and an unfinished article is", async () => {
    const found: Answer = { data: [ROW], error: null };
    expect(await findIntelStory(client(found, none, down), "a-new-story")).toBeNull();
    expect(await findIntelStory(client(found, none, { data: null, error: null }), "a-new-story")).toEqual({ story: null, article: null, missing: true });
  });
  it("GitHub activity opens without an article", async () => {
    const found: Answer = { data: [{ ...ROW, source_type: "github" }], error: null };
    expect(await findIntelStory(client(found, none, { data: null, error: null }), "a-new-story")).toMatchObject({ story: { id: "1" }, article: null });
  });
});

describe("server-rendered 404s", () => {
  beforeEach(() => {
    vi.stubGlobal("window", undefined);
    for (const m of Object.values(mocks)) m.mockReset();
    mocks.seo.mockResolvedValue({ status: "ok", seo: null });
    mocks.researchSeo.mockResolvedValue(null);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("a real report answers 200, a made-up one 404, a failed or thrown lookup 200", async () => {
    mocks.research.mockResolvedValue("ok");
    expect(await catchAll("research/a-report")).toEqual({ projectSeo: null, researchSeo: null });
    expect(mocks.research).toHaveBeenCalledWith({ data: { id: "a-report" } });
    mocks.research.mockResolvedValue("missing");
    expect(isNotFound(await thrown(catchAll("research/zz-none")))).toBe(true);
    mocks.research.mockResolvedValue("error");
    expect(await catchAll("research/a-report")).toEqual({ projectSeo: null, researchSeo: null });
    mocks.research.mockRejectedValue(new Error("down"));
    expect(await catchAll("research/a-report")).toEqual({ projectSeo: null, researchSeo: null });
  });
  it("made-up papers, repositories, extra segments and /sip-... addresses answer 404 without a lookup", async () => {
    for (const fake of ["whitepapers/zz-none", "repo/only-owner", "registry/acme/extra", "signals/a-story/extra", "validators/zz", "github/zz", "calendar/zz", "sip-filings"]) {
      expect(isNotFound(await thrown(catchAll(fake))), fake).toBe(true);
    }
    expect(mocks.research).not.toHaveBeenCalled();
  });
  it("real papers, decks, repositories and plain pages answer 200", async () => {
    for (const real of ["whitepapers/canton-index-protocol", "whitepapers/canton-index-protocol/deck/2", "repo/canton-network/wallet", "validators", "github"]) {
      expect(await catchAll(real), real).toEqual({ projectSeo: null, researchSeo: null });
    }
  });
  it("asset, channel and developer addresses: real 200, made-up 404, failed or thrown lookup 200", async () => {
    mocks.page.mockResolvedValue("ok");
    expect(await dashboard(`/asset/${realAsset}`)).toBeUndefined();
    expect(mocks.page).toHaveBeenCalledWith({ data: { path: `/asset/${realAsset}` } });
    mocks.page.mockResolvedValue("missing");
    for (const fake of ["/asset/zz-none", "/cip-media/zz", "/developers/zz-none-zz"]) expect(isNotFound(await thrown(dashboard(fake))), fake).toBe(true);
    mocks.page.mockResolvedValue("error");
    expect(await dashboard("/developers/someone")).toBeUndefined();
    mocks.page.mockRejectedValue(new Error("down"));
    expect(await dashboard("/developers/someone")).toBeUndefined();
  });
  it("other dashboard pages are not looked up", async () => {
    mocks.page.mockResolvedValue("missing");
    for (const path of ["/overview", "/developers", "/asset", "/registry/acme", "/signals/a-story", "/crm/contacts/someone"]) expect(await dashboard(path), path).toBeUndefined();
    expect(mocks.page).not.toHaveBeenCalled();
  });
  it("website projects: real 200, made-up 404, failed or thrown lookup 200", async () => {
    mocks.project.mockResolvedValue("ok");
    expect(await project("acme")).toBeUndefined();
    mocks.project.mockResolvedValue("missing");
    expect(isNotFound(await thrown(project("zz-none")))).toBe(true);
    mocks.project.mockResolvedValue("error");
    expect(await project("acme")).toBeUndefined();
    mocks.project.mockRejectedValue(new Error("down"));
    expect(await project("acme")).toBeUndefined();
  });
  it("Intelligence stories: found 200, missing 404, failed, thrown or slow lookup 200", async () => {
    const story = { id: "1", url: "https://example.com/a", title: "A new story", source_type: "github" };
    mocks.story.mockResolvedValue({ story, article: null, missing: false });
    expect(await intel("a-new-story")).toEqual({ story, article: null, resolved: true });
    mocks.story.mockResolvedValue({ story: null, article: null, missing: true });
    expect(isNotFound(await thrown(intel("zz-none")))).toBe(true);
    mocks.story.mockResolvedValue(null);
    expect(await intel("zz-none")).toEqual({ story: null, article: null, resolved: true });
    mocks.story.mockRejectedValue(new Error("down"));
    expect(await intel("zz-none")).toEqual({ story: null, article: null, resolved: true });
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    mocks.story.mockImplementation(async () => { now += 5001; return { story: null, article: null, missing: true }; });
    expect(await intel("zz-none")).toEqual({ story: null, article: null, resolved: true });
    vi.restoreAllMocks();
  });
  it("a story in the built-in list never answers 404", async () => {
    const built = SNAP.find((i) => i.title);
    if (!built) return;
    mocks.article.mockResolvedValue(null);
    const result = await intel(feedSlug(built.title || "")) as { resolved: boolean };
    expect(result.resolved).toBe(true);
    expect(mocks.story).not.toHaveBeenCalled();
  });
});

describe("navigation inside the app", () => {
  beforeEach(() => { for (const m of Object.values(mocks)) m.mockReset(); mocks.seo.mockResolvedValue({ status: "ok", seo: null }); mocks.researchSeo.mockResolvedValue(null); });
  it("never throws a 404 in the browser and runs no address lookup", async () => {
    expect(typeof window).toBe("object");
    mocks.research.mockResolvedValue("missing");
    mocks.page.mockResolvedValue("missing");
    mocks.project.mockResolvedValue("missing");
    mocks.story.mockResolvedValue({ story: null, article: null, missing: true });
    for (const splat of ["research/zz-none", "whitepapers/zz-none", "repo/zz", "registry/acme/extra", "signals/a-story/extra", "validators/zz", "github/zz", "calendar/zz", "sip-filings"]) {
      expect(await catchAll(splat), splat).toEqual({ projectSeo: null, researchSeo: null });
    }
    for (const path of ["/asset/zz-none", "/cip-media/zz", "/developers/zz-none-zz"]) expect(await dashboard(path), path).toBeUndefined();
    expect(await project("zz-none")).toBeUndefined();
    expect(await intel("zz-none")).toEqual({ story: null, article: null, resolved: true });
    expect(mocks.research).not.toHaveBeenCalled();
    expect(mocks.page).not.toHaveBeenCalled();
    expect(mocks.project).not.toHaveBeenCalled();
  });
});

describe("every address in sitemap-pages.xml", () => {
  // The same matching the router does on file names: an address no route file claims falls to the catch-all.
  const patterns = readdirSync("src/routes").filter((f) => f.endsWith(".tsx") && !f.includes(".test.") && !["__root.tsx", "_dashboard.tsx", "_dashboard.$.tsx"].includes(f)).map((file) => {
    const parts = file.replace(/\.tsx$/, "").split(".").filter((p) => p !== "_dashboard" && p !== "index");
    const body = parts.map((p) => p === "$" ? ".+" : p.startsWith("$") ? "[^/]+" : p.replace(/^\[(.*)\]$/, "$1").replace(/_$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("/");
    return { dashboard: file.startsWith("_dashboard."), rx: new RegExp(`^/${body}/?$`) };
  });
  const entries = [...pageSitemapEntries(SITEMAP_PAGE_PATHS), ...SITE_EXTRA_PAGE_ENTRIES].map((e) => e.path);

  it("passes the new checks", async () => {
    expect(entries.length).toBeGreaterThan(200);
    const counted = { catchAll: 0, research: 0, page: 0 };
    for (const path of entries) {
      const own = patterns.find((p) => p.rx.test(path));
      if (!own) {
        const plan = catchAllPlan(path.slice(1));
        counted.catchAll++;
        if (plan.kind === "research") { counted.research++; expect(await researchStatus(plan.id, researchDeps), path).toBe("ok"); }
        else expect(plan, path).toEqual({ kind: "ok" });
      } else if (own.dashboard && /^\/(?:asset|cip-media|developers)\/[^/]+\/?$/.test(path)) {
        counted.page++;
        expect(await pageStatus(path, (id) => developerStatus(id, shardFile)), path).toBe("ok");
      }
    }
    // Research reports and constituent pages are in the sitemap, so both kinds of check really ran.
    expect(counted.research).toBeGreaterThan(50);
    expect(counted.page).toBeGreaterThan(10);
  });
});
