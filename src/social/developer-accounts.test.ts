import { describe, expect, it } from "vitest";
import type { DevRow } from "@/developers/data";
import { developerAccounts, mergeDeveloperAccounts } from "./developer-accounts";
import { filterAccounts, socialAccounts } from "./social-pulse";

const row = (id: string, scope: DevRow["scope"] = "directory"): DevRow => ({ id, name: `Developer ${id}`, login: id, gid: null, scope, commits: 1, c365: null, last: null, months: null, repos: [], aka: [], cp: false, lp: false, orgs: ["digital-asset"] });
describe("developer X directory", () => {
  it("uses recorded X fields and profile URLs, never guesses from a login", () => {
    const developers = developerAccounts([row("a"), row("b"), row("c"), row("d")], {
      a: ["Digital Asset", "", "", "@Recorded"], b: ["", "", "https://twitter.com/Other", ""],
      c: ["", "", "https://example.com", ""], d: ["", "", "", "https://x.com/user/status/1"],
    });
    expect(developers.map((d) => d.handle)).toEqual(["recorded", "other"]);
  });
  it("deduplicates shared company/developer handles without changing company scores", () => {
    const companies = socialAccounts([{ id: "company", name: "Company", links: [{ type: "x", url: "https://x.com/shared" }] }]);
    const developers = developerAccounts([row("a"), row("b"), row("a")], { a: ["", "", "", "Shared"], b: ["", "", "", "shared"] });
    const merged = mergeDeveloperAccounts(companies, developers);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.developers!.map((d) => d.id)).toEqual(["a", "b"]);
    expect(merged[0]!.pulse).toBe(companies[0]!.pulse);
    expect(merged[0]!.pulseBreakdown).toEqual(companies[0]!.pulseBreakdown);
    expect(companies[0]!.developers).toBeUndefined();
  });
  it("does not invent developer-only Pulse or X audience metrics", () => {
    const merged = mergeDeveloperAccounts([], developerAccounts([row("a")], { a: ["", "", "", "actual"] }));
    expect(merged[0]!.pulseBreakdown).toBeUndefined();
    expect(merged[0]!.live).toBeUndefined();
    expect(merged[0]!.companies).toEqual([]);
  });
  it("filters developers by type, scope, organization and searchable identity", () => {
    const companies = socialAccounts([{ id: "c", name: "Company", links: [{ type: "x", url: "https://x.com/company" }] }]);
    const merged = mergeDeveloperAccounts(companies, developerAccounts([row("alice", "canton_core"), row("bob", "feed")], {
      alice: ["Digital Asset", "", "", "alice_x"], bob: ["Other", "", "", "bob_x"],
    }));
    expect(filterAccounts(merged, { type: "developers" })).toHaveLength(2);
    expect(filterAccounts(merged, { type: "companies" }).map((a) => a.handle)).toEqual(["company"]);
    expect(filterAccounts(merged, { type: "developers", scope: "canton_core", organization: "Digital Asset", q: "alice" }).map((a) => a.handle)).toEqual(["alice_x"]);
    expect(filterAccounts(merged, { scope: "feed", organization: "Digital Asset" })).toEqual([]);
    expect(filterAccounts(merged, { q: "Digital Asset" }).map((a) => a.handle)).toEqual(["alice_x"]);
  });
  it("requires scope and organization to match the same developer on a shared handle", () => {
    const merged = mergeDeveloperAccounts([], developerAccounts([row("a", "canton_core"), row("b", "feed")], {
      a: ["A", "", "", "shared"], b: ["B", "", "", "shared"],
    }));
    expect(filterAccounts(merged, { scope: "canton_core", organization: "B" })).toEqual([]);
  });
});