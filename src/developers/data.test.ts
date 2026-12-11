import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_SCOPE, DEV_SHARDS, needsFeedIndex, parseIndex, rankRows, REPO_SHARDS, SCOPE_FILTERS, SCOPE_ORDER, scopeMatches, shardOf, type DevRow, type Scope } from "./data";

const DIR = path.resolve(__dirname, "../../public/canton/data/developers");
const read = (f: string) => JSON.parse(readFileSync(path.join(DIR, f), "utf8"));

describe("scope filter", () => {
  it("defaults to all scopes, listed All first and then Canton core", () => {
    expect(DEFAULT_SCOPE).toBe("all");
    expect(SCOPE_FILTERS.map(([k]) => k)).toEqual(["all", "canton_core", "canton", "directory", "org", "feed"]);
    const order = (["feed", "org", "directory", "canton_core"] as Scope[]).sort((a, b) => SCOPE_ORDER[a] - SCOPE_ORDER[b]);
    expect(order).toEqual(["canton_core", "directory", "org", "feed"]);
  });
  it("Canton core + Directory still matches both", () => {
    expect(scopeMatches("canton", "canton_core")).toBe(true);
    expect(scopeMatches("canton", "directory")).toBe(true);
    expect(scopeMatches("canton", "feed")).toBe(false);
    expect(scopeMatches("canton", "org")).toBe(false);
  });
  it("offers All, Canton core, Directory, Feed and Org", () => {
    expect(SCOPE_FILTERS.map(([k]) => k)).toEqual(expect.arrayContaining(["all", "canton_core", "directory", "feed", "org"]));
    for (const s of ["canton_core", "directory", "feed", "org"] as Scope[]) {
      expect(scopeMatches("all", s)).toBe(true);
      expect(scopeMatches(s, s)).toBe(true);
    }
    expect(scopeMatches("feed", "org")).toBe(false);
  });
  it("loads the feed index only when the filter needs it", () => {
    expect(needsFeedIndex("canton")).toBe(false);
    expect(needsFeedIndex("directory")).toBe(false);
    expect(needsFeedIndex("feed")).toBe(true);
    expect(needsFeedIndex("org")).toBe(true);
    expect(needsFeedIndex("all")).toBe(true);
  });
  it("ranks Canton and feed developers apart and leaves org members unranked", () => {
    const row = (id: string, scope: Scope) => ({ id, scope }) as DevRow;
    const rank = rankRows([row("a", "feed"), row("b", "canton_core"), row("c", "org"), row("d", "directory"), row("e", "feed")]);
    expect([rank.get("a"), rank.get("b"), rank.get("c"), rank.get("d"), rank.get("e")]).toEqual([1, 1, undefined, 2, 2]);
  });
  it("hashes ids into shards like the build script", () => {
    expect(shardOf("gh-octocat", 256)).toBe(shardOf("gh-octocat", 256));
    expect(shardOf("", 64)).toBe(0);
    expect(shardOf("ab", 1000)).toBe((97 * 31 + 98) % 1000);
  });
});

describe("built developer data", () => {
  const main = read("index.json"), feed = read("index-feed.json");
  const rows = [...parseIndex(main).rows, ...parseIndex(feed).rows];

  it("matches the shard constants the profile page uses", () => {
    expect(main.shards).toBe(DEV_SHARDS);
    expect(main.repoShards).toBe(REPO_SHARDS);
  });
  it("has no duplicate developers: unique ids and unique GitHub logins", () => {
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    const logins = rows.map((r) => r.login?.toLowerCase()).filter(Boolean);
    expect(new Set(logins).size).toBe(logins.length);
    // A new account never duplicates an existing developer's name or aka by login.
    const names = new Set(rows.filter((r) => !r.id.startsWith("gh-")).flatMap((r) => [r.name, ...r.aka].map((n) => n.toLowerCase())));
    expect(rows.filter((r) => r.id.startsWith("gh-") && names.has(r.login!.toLowerCase()))).toEqual([]);
  });
  it("keeps every scope in its own index and counts them", () => {
    expect(parseIndex(main).rows.every((r) => r.scope === "canton_core" || r.scope === "directory")).toBe(true);
    expect(parseIndex(feed).rows.every((r) => r.scope === "feed" || r.scope === "org")).toBe(true);
    for (const s of ["canton_core", "directory", "feed", "org"] as Scope[]) expect(rows.filter((r) => r.scope === s).length).toBe(main.counts[s]);
  });
  it("ships no e-mail addresses", () => {
    const email = /[\w.+-]+@[\w-]+\.[\w.]{2,}/;
    for (const f of ["index.json", "index-feed.json", ...readdirSync(path.join(DIR, "d")).map((x) => `d/${x}`)]) {
      const text = readFileSync(path.join(DIR, f), "utf8");
      expect(text.includes("public_email"), f).toBe(false);
      expect(email.test(text), f).toBe(false);
    }
  });
  it("finds every developer's profile in its shard", () => {
    const sample = rows.filter((_, i) => i % 997 === 0);
    for (const r of sample) expect(read(`d/${shardOf(r.id, DEV_SHARDS)}.json`)[r.id]?.name).toBe(r.name);
  });
});
