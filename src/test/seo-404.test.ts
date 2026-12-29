import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isNotFound, isRedirect } from "@tanstack/react-router";
import type { FeedStoryResult } from "@/lib/server/feed-story.server";
import type { RegistryProject } from "@/lib/project-seo/build";

const mocks = vi.hoisted(() => ({ share: vi.fn(), project: vi.fn(), research: vi.fn(), db: vi.fn() }));
vi.mock("@/lib/feed-story.functions", () => ({ getFeedStoryShare: mocks.share }));
vi.mock("@/lib/project-seo/project-seo.functions", () => ({ getProjectSeo: mocks.project }));
vi.mock("@/lib/research-seo.functions", () => ({ getResearchSeo: mocks.research }));
vi.mock("@/lib/server/public-db", () => ({ publicDb: mocks.db }));
vi.mock("@/components/dashboard/FeedMount", () => ({ FeedMount: () => null }));

import { feedStoryShare, findFeedStory } from "@/lib/server/feed-story.server";
import { lookupProject } from "@/lib/project-seo/lookup.server";
import { Route as StoryRoute } from "@/routes/_dashboard.signals.$slug";
import { Route as DashRoute } from "@/routes/_dashboard.$";

type Loader = (a: { params: Record<string, string> }) => Promise<unknown>;
const storyLoader = (slug: string) => (StoryRoute.options.loader as unknown as Loader)({ params: { slug } });
const companyLoader = (splat: string) => (DashRoute.options.loader as unknown as Loader)({ params: { _splat: splat } });
const thrown = async (run: Promise<unknown>) => run.then(() => null, (e: unknown) => e);

const ITEM = { id: "1", url: "https://example.com/a", title: "A real story", description: "What happened.", host: "example.com", source_type: "github", project_ids: [], published_at: null, fetched_at: null, meta: {} };
const OK: FeedStoryResult = { status: "ok", item: ITEM, article: null };
const SEO = { title: "Acme | Canton Signals", description: "Acme.", url: "https://canton.w3ai.io/registry/acme", jsonLd: "{}" };

describe("story share lookup", () => {
  it("reports ok, missing and error separately", async () => {
    expect(await feedStoryShare("a-real-story", async () => OK)).toEqual({ status: "ok", title: "A real story", summary: "What happened.", image: null });
    expect(await feedStoryShare("zz-none", async () => ({ status: "missing" }))).toEqual({ status: "missing" });
    expect(await feedStoryShare("x", async () => ({ status: "error" }))).toEqual({ status: "error" });
    expect(await feedStoryShare("x", async () => { throw new Error("down"); })).toEqual({ status: "error" });
  });
  it("counts a lookup slower than the time limit as an error, not as missing", async () => {
    expect(await feedStoryShare("x", () => new Promise<FeedStoryResult>((done) => setTimeout(() => done({ status: "missing" }), 200)), 10)).toEqual({ status: "error" });
  });
  it("a failed read of the found item is an error, and an empty one is missing", async () => {
    const db = (final: { data: unknown; error: unknown }) => ({ from: () => {
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "ilike", "order", "eq"]) chain[k] = () => chain;
      chain["limit"] = () => Promise.resolve({ data: [{ id: "1", title: "A real story" }], error: null });
      chain["maybeSingle"] = () => Promise.resolve(final);
      return chain;
    } });
    mocks.db.mockReturnValue(db({ data: null, error: { message: "connection reset" } }));
    expect(await findFeedStory("a-real-story")).toEqual({ status: "error" });
    mocks.db.mockReturnValue(db({ data: null, error: null }));
    expect(await findFeedStory("a-real-story")).toEqual({ status: "missing" });
    mocks.db.mockReturnValue(db({ data: ITEM, error: null }));
    expect((await findFeedStory("a-real-story")).status).toBe("ok");
  });
});

describe("company lookup", () => {
  const deps = (added: (id: string) => Promise<boolean | null>) => ({
    projects: async () => [{ id: "acme" }] as unknown as RegistryProject[],
    build: async () => SEO,
    added,
    ms: 20,
  });
  it("a snapshot company is ok without reading the database", async () => {
    const added = vi.fn(async () => false);
    expect(await lookupProject("acme", deps(added))).toEqual({ status: "ok", seo: SEO });
    expect(added).not.toHaveBeenCalled();
  });
  it("a company added by the daily check is listed", async () => {
    expect(await lookupProject("brand-new", deps(async () => true))).toEqual({ status: "listed" });
  });
  it("is missing only when both lookups worked and found nothing", async () => {
    expect(await lookupProject("zz-none", deps(async () => false))).toEqual({ status: "missing" });
    expect(await lookupProject("Acme", deps(async () => false))).toEqual({ status: "missing" });
  });
  it("a failed, thrown or slow additions read is an error", async () => {
    expect(await lookupProject("zz-none", deps(async () => null))).toEqual({ status: "error" });
    expect(await lookupProject("zz-none", deps(async () => { throw new Error("down"); }))).toEqual({ status: "error" });
    expect(await lookupProject("zz-none", deps(() => new Promise((done) => setTimeout(() => done(false), 200))))).toEqual({ status: "error" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await lookupProject("zz-none", { ...deps(async () => false), projects: async () => { throw new Error("no snapshot"); } })).toEqual({ status: "error" });
  });
  it("ids the Registry page resolves from its own object never answer missing", async () => {
    expect(await lookupProject("constructor", deps(async () => false))).toEqual({ status: "listed" });
  });
});

describe("server-rendered 404s", () => {
  beforeEach(() => { vi.stubGlobal("window", undefined); mocks.share.mockReset(); mocks.project.mockReset(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("a missing story answers 404", async () => {
    mocks.share.mockResolvedValue({ status: "missing" });
    expect(isNotFound(await thrown(storyLoader("zz-none")))).toBe(true);
  });
  it.each([
    ["stellar-xlm-just-beat-xrp-ledger-by-1-6-billion-in-2026-tokenized-fund-growth", "/signals/$slug"],
    ["lido-begins-launchnodes-validator-exits-after-breach", "/signals"],
  ])("a shared address without an article leads on, until it has one: %s", async (slug, to) => {
    mocks.share.mockResolvedValue({ status: "missing" });
    const moved = await thrown(storyLoader(slug));
    expect(isRedirect(moved) && [moved.options.to, moved.status]).toEqual([to, 307]);
    const share = { status: "ok", title: "Now written", summary: "", image: null };
    mocks.share.mockResolvedValue(share);
    expect(await storyLoader(slug)).toEqual({ share });
  });
  it("a failed, timed-out or thrown story lookup keeps the page", async () => {
    mocks.share.mockResolvedValue({ status: "error" });
    expect(await storyLoader("a-real-story")).toEqual({ share: null });
    mocks.share.mockRejectedValue(new Error("down"));
    expect(await storyLoader("a-real-story")).toEqual({ share: null });
  });
  it("a found story keeps its tags", async () => {
    const share = { status: "ok", title: "A real story", summary: "What happened.", image: null };
    mocks.share.mockResolvedValue(share);
    expect(await storyLoader("a-real-story")).toEqual({ share });
  });
  it("a missing company answers 404", async () => {
    mocks.project.mockResolvedValue({ status: "missing" });
    expect(isNotFound(await thrown(companyLoader("registry/zz-none")))).toBe(true);
  });
  it("snapshot, added and failed company lookups answer 200", async () => {
    mocks.project.mockResolvedValue({ status: "ok", seo: SEO });
    expect(await companyLoader("registry/acme")).toEqual({ projectSeo: SEO, researchSeo: null });
    mocks.project.mockResolvedValue({ status: "listed" });
    expect(await companyLoader("registry/brand-new")).toEqual({ projectSeo: null, researchSeo: null });
    mocks.project.mockResolvedValue({ status: "error" });
    expect(await companyLoader("registry/acme")).toEqual({ projectSeo: null, researchSeo: null });
    mocks.project.mockRejectedValue(new Error("down"));
    expect(await companyLoader("registry/acme")).toEqual({ projectSeo: null, researchSeo: null });
  });
  it("an id that cannot be decoded keeps the page and runs no lookup", async () => {
    expect(await companyLoader("registry/%E0%A4%A")).toEqual({ projectSeo: null, researchSeo: null });
    expect(mocks.project).not.toHaveBeenCalled();
  });
  it("other dashboard pages are not looked up", async () => {
    expect(await companyLoader("registry")).toEqual({ projectSeo: null, researchSeo: null });
    expect(mocks.project).not.toHaveBeenCalled();
  });
});

describe("navigation inside the app", () => {
  beforeEach(() => { mocks.share.mockReset(); mocks.project.mockReset(); });
  it("never throws a 404 in the browser", async () => {
    expect(typeof window).toBe("object");
    mocks.share.mockResolvedValue({ status: "missing" });
    expect(await storyLoader("zz-none")).toEqual({ share: null });
    mocks.project.mockResolvedValue({ status: "missing" });
    expect(await companyLoader("registry/zz-none")).toEqual({ projectSeo: null, researchSeo: null });
  });
});
