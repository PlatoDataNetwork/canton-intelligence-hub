import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseIndex } from "@/developers/data";
import { DRAFT, toContact } from "@/crm/directory";
import { matches } from "@/crm/api";

/** The CRM lists the /developers directory itself; CRM state only overlays it. */
const load = (f: string) => parseIndex(JSON.parse(readFileSync(`public/canton/data/developers/${f}`, "utf8")));
const profiles = JSON.parse(readFileSync("public/canton/data/developers/profiles.json", "utf8"));

describe("CRM directory", () => {
  const rows = [...load("index.json").rows, ...load("index-feed.json").rows];
  const contacts = rows.map((r) => toContact(r, profiles[r.id], undefined));

  it("has every /developers developer exactly once", () => {
    expect(contacts.length).toBe(rows.length);
    expect(new Set(contacts.map((c) => c.github_login.toLowerCase())).size).toBe(contacts.length);
    expect(contacts.length).toBeGreaterThan(20_000);
  });

  it("starts untouched developers at New with a draft id, and overlays saved CRM work", () => {
    const r = rows.find((x) => x.login)!;
    expect(toContact(r, undefined, undefined)).toMatchObject({ id: DRAFT + r.login, stage: "new", tags: [] });
    const saved = toContact(r, undefined, {
      id: "11111111-1111-1111-1111-111111111111", github_login: r.login!, stage: "contacted", owner_id: null,
      tags: ["vip"], next_follow_up: null, last_touched_at: null, public_email: null,
    });
    expect(saved).toMatchObject({ id: "11111111-1111-1111-1111-111111111111", stage: "contacted", tags: ["vip"], contributions: r.commits });
  });

  it("filters on directory facts and CRM state", () => {
    const withCompany = contacts.filter((c) => c.company);
    expect(withCompany.length).toBeGreaterThan(1000);
    const co = withCompany[0]!.company!;
    expect(contacts.filter((c) => matches(c, { company: co })).every((c) => c.company!.toLowerCase().includes(co.toLowerCase()))).toBe(true);
    expect(contacts.filter((c) => matches(c, { stage: "contacted" }))).toHaveLength(0);
    expect(contacts.filter((c) => matches(c, { scope: "canton_core" })).length).toBe(rows.filter((r) => r.scope === "canton_core").length);
  });
});
