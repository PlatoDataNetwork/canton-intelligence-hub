import { describe, expect, it } from "vitest";
import {
  attachLive, companyPostures, extractEntities, filterAccounts, linkHosts, ownedOnlyAccounts, percentile,
  channelCoverage, postingClock, postureOf, publishingCadence, pulseSummary, sectorPresence,
  socialAccounts, sortAccounts, topPosts, xHandle,
  type BrandAccount, type SocialProject,
} from "./social-pulse";
import type { XDataBundle, XPost } from "@/xdata/x-data";

const project = (id: string, over: Partial<SocialProject> = {}): SocialProject =>
  ({ id, name: id.toUpperCase(), links: [], adoption: { news_mentions: 0 }, relationship_count: 0, ...over });

const post = (over: Partial<XPost> = {}): XPost => ({
  id: "1", text: "", createdAt: "2026-12-20T00:00:00.000Z", likes: 0, reposts: 0, replies: 0,
  quotes: 0, bookmarks: 0, impressions: 0, profileClicks: null, linkClicks: null, ...over,
});

describe("xHandle", () => {
  it("accepts public X and legacy Twitter profiles", () => {
    expect(xHandle("https://x.com/CantonSignals")).toBe("cantonsignals");
    expect(xHandle("https://www.twitter.com/@Example/")).toBe("example");
    expect(xHandle("https://mobile.x.com/Example")).toBe("example");
  });
  it("rejects post links, reserved paths, other hosts and non-URLs", () => {
    for (const url of [
      "https://evil.test/x.com/example", "https://x.com/search", "https://x.com/example/status/12",
      "javascript:alert(1)", "https://x.com/i/communities/5", "https://x.com/home", "https://x.com/",
      "https://x.com/sixteencharacter", "", null, 42,
    ]) expect(xHandle(url as unknown)).toBeNull();
  });
});

describe("socialAccounts", () => {
  it("deduplicates a shared handle while keeping every company behind it", () => {
    const accounts = socialAccounts([
      project("a", { links: [{ type: "x", url: "https://x.com/Shared" }, { type: "x", url: "https://twitter.com/shared" }] }),
      project("b", { links: [{ type: "x", url: "https://x.com/shared" }] }),
    ]);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]!.companies.map((c) => c.id)).toEqual(["a", "b"]);
  });
  it("keeps every directory account, not only the owned ones", () => {
    const projects = Array.from({ length: 19 }, (_, i) => project(String(i), { links: [{ type: "x", url: `https://x.com/company${i}` }] }));
    expect(socialAccounts(projects)).toHaveLength(19);
    expect(socialAccounts([])).toHaveLength(0);
  });
  it("marks our own brands as owned and nobody else", () => {
    const accounts = socialAccounts([
      project("a", { links: [{ type: "x", url: "https://x.com/CantonSignals" }] }),
      project("b", { links: [{ type: "x", url: "https://x.com/someoneelse" }] }),
    ]);
    expect(accounts.find((a) => a.handle === "cantonsignals")!.owned).toBe(true);
    expect(accounts.find((a) => a.handle === "someoneelse")!.owned).toBe(false);
  });
  it("collects channels across companies and sorts them in page order", () => {
    const accounts = socialAccounts([
      project("a", { links: [{ type: "x", url: "https://x.com/shared" }, { type: "discord", url: "https://discord.gg/a" }] }),
      project("b", { links: [{ type: "x", url: "https://x.com/shared" }, { type: "linkedin", url: "https://linkedin.com/company/b" }] }),
    ]);
    expect(accounts[0]!.channels).toEqual(["x", "linkedin", "discord"]);
  });
  it("reads posture from the company's public code, not from the handle", () => {
    const links = [{ type: "x", url: "https://x.com/one" }];
    expect(socialAccounts([project("a", { links })], () => true)[0]!.posture).toBe("amplified");
    expect(socialAccounts([project("a", { links })], () => false)[0]!.posture).toBe("broadcast");
  });
  it("ignores a company with no X link at all", () => {
    expect(socialAccounts([project("a", { links: [{ type: "website", url: "https://a.test" }] })])).toHaveLength(0);
  });
});

describe("postureOf", () => {
  it("names all four quadrants", () => {
    expect(postureOf(true, true)).toBe("amplified");
    expect(postureOf(true, false)).toBe("broadcast");
    expect(postureOf(false, true)).toBe("quiet");
    expect(postureOf(false, false)).toBe("dark");
  });
});

describe("percentile", () => {
  it("keeps the Pulse breakdown equal to the existing three-axis average", () => {
    const accounts = socialAccounts([
      project("a", { links: [{ type: "x", url: "https://x.com/alpha" }] }),
      project("b", { links: [{ type: "x", url: "https://x.com/beta" }, { type: "docs", url: "https://beta.test/docs" }], adoption: { news_mentions: 4 }, relationship_count: 2 }),
    ]);
    expect(accounts[0]!.pulseBreakdown).toEqual({ channels: 25, news: 25, relationships: 25, population: 2 });
    expect(accounts[1]!.pulseBreakdown).toEqual({ channels: 75, news: 75, relationships: 75, population: 2 });
    expect(accounts.map((a) => a.pulse)).toEqual([25, 75]);
  });
  it("counts ties as half and handles an empty population", () => {
    expect(percentile([1, 2, 3, 4], 3)).toBe(63);
    expect(percentile([5, 5, 5], 5)).toBe(50);
    expect(percentile([], 1)).toBe(0);
    expect(percentile([1, 2, 3], 9)).toBe(100);
  });
});

describe("extractEntities", () => {
  it("pulls links, hashtags and mentions once each, in first-seen order", () => {
    const e = extractEntities([
      "Live now https://canton.w3ai.io/registry #Canton #canton @CantonSignals",
      "again https://canton.w3ai.io/registry and @cantonsignals plus #RWA",
    ]);
    expect(e.links).toEqual(["https://canton.w3ai.io/registry"]);
    expect(e.hashtags).toEqual(["#canton", "#rwa"]);
    expect(e.mentions).toEqual(["@cantonsignals"]);
  });
  it("trims trailing punctuation from a link and skips an email address", () => {
    expect(extractEntities(["see https://a.test/x."]).links).toEqual(["https://a.test/x"]);
    expect(extractEntities(["mail me at a@b.test"]).mentions).toEqual([]);
  });
  it("survives a non-string entry", () => {
    expect(extractEntities([undefined as unknown as string, "#ok"]).hashtags).toEqual(["#ok"]);
  });
});

describe("linkHosts", () => {
  it("ranks hosts by count, dropping www and unparsable links", () => {
    expect(linkHosts(["https://www.a.test/1", "https://a.test/2", "https://b.test", "nope"]))
      .toEqual([{ host: "a.test", count: 2 }, { host: "b.test", count: 1 }]);
  });
});

const bundle = (handle: string, over: Record<string, unknown> = {}): XDataBundle => ({
  generatedAt: "2026-12-27T00:00:00.000Z",
  accounts: [{ handle, fetchedAt: "2026-12-27T00:00:00.000Z", name: "Brand", followers: 100, postCount: 7, posts: [post({ likes: 3, text: "hi https://a.test #x" })], ...over }],
});

describe("attachLive / ownedOnlyAccounts", () => {
  it("matches the bundle to a directory account whatever the handle's case", () => {
    const accounts = socialAccounts([project("a", { links: [{ type: "x", url: "https://x.com/brand" }] })]);
    attachLive(accounts, bundle("Brand"));
    expect(accounts[0]!.live?.followers).toBe(100);
    expect(accounts[0]!.live?.metrics.likes).toBe(3);
    expect(accounts[0]!.live?.entities.links).toEqual(["https://a.test"]);
  });
  it("adds a tracked brand no registry company publishes, and never twice", () => {
    const accounts = socialAccounts([project("a", { links: [{ type: "x", url: "https://x.com/other" }] })]);
    const extra = ownedOnlyAccounts(accounts, bundle("Brand"));
    expect(extra.map((a) => a.handle)).toEqual(["brand"]);
    expect(extra[0]!.owned).toBe(true);
    attachLive(accounts, bundle("other"));
    expect(ownedOnlyAccounts(accounts, bundle("other"))).toHaveLength(0);
  });
  it("leaves live undefined when there is no bundle", () => {
    const accounts = socialAccounts([project("a", { links: [{ type: "x", url: "https://x.com/brand" }] })]);
    expect(attachLive(accounts, undefined)[0]!.live).toBeUndefined();
  });
});

describe("filterAccounts", () => {
  const accounts = socialAccounts([
    project("a", { name: "Alpha", focus: "Banking", links: [{ type: "x", url: "https://x.com/alpha" }, { type: "discord", url: "https://discord.gg/a" }] }),
    project("b", { name: "Beta", focus: "Custody", links: [{ type: "x", url: "https://x.com/CantonSignals" }] }),
  ], (id) => id === "a");
  attachLive(accounts, bundle("CantonSignals"));
  it("filters by posture, channel, sector and tracking state", () => {
    expect(filterAccounts(accounts, { posture: "amplified" }).map((a) => a.handle)).toEqual(["alpha"]);
    expect(filterAccounts(accounts, { channel: "discord" }).map((a) => a.handle)).toEqual(["alpha"]);
    expect(filterAccounts(accounts, { focus: "Custody" }).map((a) => a.handle)).toEqual(["cantonsignals"]);
    expect(filterAccounts(accounts, { tracked: "tracked" }).map((a) => a.handle)).toEqual(["cantonsignals"]);
    expect(filterAccounts(accounts, { tracked: "owned" }).map((a) => a.handle)).toEqual(["cantonsignals"]);
    expect(filterAccounts(accounts, { tracked: "untracked" }).map((a) => a.handle)).toEqual(["alpha"]);
  });
  it("searches the handle, the company names and the live profile name", () => {
    expect(filterAccounts(accounts, { q: "alph" }).map((a) => a.handle)).toEqual(["alpha"]);
    expect(filterAccounts(accounts, { q: "Beta" }).map((a) => a.handle)).toEqual(["cantonsignals"]);
    expect(filterAccounts(accounts, { q: "brand" }).map((a) => a.handle)).toEqual(["cantonsignals"]);
    expect(filterAccounts(accounts, { q: "nothing" })).toHaveLength(0);
  });
});

describe("sortAccounts", () => {
  const accounts = socialAccounts([
    project("a", { name: "Alpha", links: [{ type: "x", url: "https://x.com/alpha" }], adoption: { news_mentions: 9 } }),
    project("b", { name: "Beta", links: [{ type: "x", url: "https://x.com/beta" }, { type: "discord", url: "https://d.test" }] }),
  ]);
  attachLive(accounts, bundle("beta"));
  it("orders by each key and keeps tracked accounts ahead on audience", () => {
    expect(sortAccounts(accounts, "handle").map((a) => a.handle)).toEqual(["alpha", "beta"]);
    expect(sortAccounts(accounts, "channels")[0]!.handle).toBe("beta");
    expect(sortAccounts(accounts, "followers")[0]!.handle).toBe("beta");
    expect(sortAccounts(accounts, "engagement")[0]!.handle).toBe("beta");
    expect(sortAccounts(accounts, "nonsense")).toHaveLength(2);
  });
  it("does not mutate the input order", () => {
    const before = accounts.map((a) => a.handle);
    sortAccounts(accounts, "handle");
    expect(accounts.map((a) => a.handle)).toEqual(before);
  });
});

describe("pulseSummary", () => {
  it("counts live figures from tracked accounts only and never from the directory", () => {
    const projects = [
      project("a", { links: [{ type: "x", url: "https://x.com/alpha" }] }),
      project("b", { links: [{ type: "website", url: "https://b.test" }] }),
    ];
    const accounts = socialAccounts(projects);
    attachLive(accounts, bundle("alpha"));
    const s = pulseSummary(accounts, projects);
    expect(s.accounts).toBe(1);
    expect(s.companies).toBe(1);
    expect(s.tracked).toBe(1);
    expect(s.followers).toBe(100);
    expect(s.metrics.likes).toBe(3);
    expect(s.socialShare).toBeCloseTo(0.5);
    expect(s.byPosture.broadcast).toBe(1);
  });
  it("reports a failed tracked account as untracked rather than as a zero", () => {
    const projects = [project("a", { links: [{ type: "x", url: "https://x.com/alpha" }] })];
    const accounts = socialAccounts(projects);
    attachLive(accounts, bundle("alpha", { error: "Rate limited", posts: [], followers: undefined }));
    const s = pulseSummary(accounts, projects);
    expect(s.tracked).toBe(0);
    expect(s.followers).toBe(0);
  });
});

describe("topPosts / publishingCadence", () => {
  const accounts = socialAccounts([project("a", { links: [{ type: "x", url: "https://x.com/alpha" }] })]);
  attachLive(accounts, bundle("alpha", { posts: [
    post({ id: "1", likes: 1, createdAt: "2026-12-26T10:00:00.000Z" }),
    post({ id: "2", likes: 50, createdAt: "2026-12-27T10:00:00.000Z", impressions: 900 }),
    post({ id: "3", likes: 5, createdAt: "2026-12-27T11:00:00.000Z", reply: true }),
  ] }));
  it("ranks posts by engagement across accounts", () => {
    expect(topPosts(accounts, 2).map((t) => t.post.id)).toEqual(["2", "3"]);
    expect(topPosts(accounts)[0]!.handle).toBe("alpha");
  });
  it("splits posts from replies per UTC day, oldest first", () => {
    const days = publishingCadence(accounts, 2, Date.parse("2026-12-27T12:00:00.000Z"));
    expect(days.map((d) => d.day)).toEqual(["2026-12-26", "2026-12-27"]);
    expect(days[1]).toMatchObject({ posts: 1, replies: 1, engagements: 55, impressions: 900 });
  });
});

describe("companyPostures", () => {
  it("counts every company, so quiet and dark are real rather than always zero", () => {
    const projects: SocialProject[] = [
      { id: "a", name: "A", links: [{ type: "x", url: "https://x.com/a" }] },
      { id: "b", name: "B", links: [{ type: "x", url: "https://x.com/b" }] },
      { id: "c", name: "C", links: [{ type: "website", url: "https://c.test" }] },
      { id: "d", name: "D", links: [] },
    ];
    expect(companyPostures(projects, (id) => id === "a" || id === "c"))
      .toEqual({ amplified: 1, broadcast: 1, quiet: 1, dark: 1 });
  });
});

describe("channelCoverage", () => {
  it("counts a company once per channel and sorts by reach", () => {
    const rows = channelCoverage([
      project("a", { links: [{ type: "x", url: "https://x.com/a" }, { type: "linkedin", url: "l" }, { type: "github", url: "g" }, { type: "x", url: "https://x.com/a2" }] }),
      project("b", { links: [{ type: "x", url: "https://x.com/b" }] }),
    ]);
    expect(rows[0]).toMatchObject({ key: "x", companies: 2, share: 1 });
    expect(rows.find((r) => r.key === "linkedin")).toMatchObject({ companies: 1 });
    expect(rows.find((r) => r.key === "github")).toBeUndefined();
  });
  it("leaves out a channel nobody publishes", () => {
    expect(channelCoverage([project("a", { links: [{ type: "x", url: "https://x.com/a" }] })]).map((r) => r.key)).toEqual(["x"]);
  });
});

describe("sectorPresence", () => {
  it("reports how much of each sector is on X", () => {
    const rows = sectorPresence([
      project("a", { focus: "Custody", links: [{ type: "x", url: "https://x.com/a" }] }),
      project("b", { focus: "Custody" }),
      project("c", { focus: "Trading", links: [{ type: "x", url: "https://x.com/c" }] }),
    ]);
    expect(rows[0]).toMatchObject({ focus: "Custody", companies: 2, onX: 1, share: 0.5 });
    expect(rows[1]).toMatchObject({ focus: "Trading", onX: 1, share: 1 });
  });
  it("ignores a company with no sector", () => {
    expect(sectorPresence([project("a")])).toEqual([]);
  });
});

describe("postingClock", () => {
  it("buckets posts by UTC hour", () => {
    const clock = postingClock([{ createdAt: "2026-12-01T09:30:00Z" }, { createdAt: "2026-12-02T09:05:00Z" }, { createdAt: "2026-12-02T23:00:00Z" }]);
    expect(clock[9]).toBe(2);
    expect(clock[23]).toBe(1);
    expect(clock).toHaveLength(24);
  });
});

describe("pinning this desk", () => {
  const acct = (handle: string, pulse: number): BrandAccount => ({
    handle, companies: [], channels: [], posture: "broadcast", code: false,
    news: 0, relationships: 0, owned: false, pulse,
  });
  it("puts Canton Signals first whatever the sort, without touching the rest of the order", () => {
    const list = [acct("zeta", 99), acct("cantonsignals", 1), acct("alpha", 50)];
    expect(sortAccounts(list, "pulse").map((a) => a.handle)).toEqual(["cantonsignals", "zeta", "alpha"]);
    expect(sortAccounts(list, "handle").map((a) => a.handle)).toEqual(["cantonsignals", "alpha", "zeta"]);
  });
  it("leaves the order alone when the pinned account is absent", () => {
    expect(sortAccounts([acct("zeta", 99), acct("alpha", 50)], "pulse").map((a) => a.handle)).toEqual(["zeta", "alpha"]);
  });
});
