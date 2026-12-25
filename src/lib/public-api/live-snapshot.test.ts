import { beforeEach, describe, expect, it, vi } from "vitest";
const store = vi.hoisted(() => ({ run: { started_at: "2099-01-01T06:00:10.000Z" } as { started_at: string } | null, owners: [] as unknown[], fail: false }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (table: string) => {
  const error = store.fail ? { message: "down" } : null;
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "limit"]) chain[m] = () => chain;
  chain["order"] = () => table === "registry_additions" ? Promise.resolve({ data: [{ project: { id: "brand-new", name: "Brand New", website: "https://new.example", descriptions: [{ text: "Found by the daily check." }], links: [{ type: "website", url: "https://new.example" }] } }], error }) : chain;
  chain["maybeSingle"] = async () => ({ data: store.run, error });
  chain["in"] = async () => ({ data: store.owners, error });
  return chain;
} } }));
// The rules are the same on every site, whether or not it has an official directory.
vi.mock("./live-config", async (original) => ({ ...await original<typeof import("./live-config")>(), HAS_OFFICIAL_DIRECTORY: true }));

describe("live project snapshot", () => {
  beforeEach(() => { vi.resetModules(); store.fail = false; process.env["SUPABASE_SERVICE_ROLE_KEY"] = "test"; });
  it("dates the list by the last successful directory check and adds what it found", async () => {
    const data = await import("./data"), live = await import("./live-snapshot.server");
    const before = data.listProjects({}).total;
    await live.refreshDirectory();
    expect(data.SNAPSHOT_AT).toBe("2099-01-01T06:00:10.000Z");
    expect(data.snapshotFreshness(Date.parse("2099-01-01T09:00:00Z"))).toMatchObject({ snapshot_stale: false, profiles_built_at: data.PROFILES_BUILT_AT });
    expect(data.listProjects({}).total).toBe(before + 1);
    expect(data.projectDetail(data.findProject("brand-new")!)).toMatchObject({ name: "Brand New", description: "Found by the daily check." });
  });
  it("keeps the bundled date when the database can't be read or this host has no key", async () => {
    const data = await import("./data"), live = await import("./live-snapshot.server");
    store.fail = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await live.refreshDirectory();
    delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
    await live.refreshDirectory();
    expect(data.SNAPSHOT_AT).toBe(data.PROFILES_BUILT_AT);
    expect(data.snapshotFreshness(Date.parse(data.PROFILES_BUILT_AT!) + 2 * 86400_000).snapshot_stale).toBe(true);
  });
  it("replaces GitHub figures with a newer stored refresh, within any repository limit", async (context) => {
    const data = await import("./data"), live = await import("./live-snapshot.server"), { REPO_LIMITS } = await import("./live-config");
    const pages = Math.ceil(data.listProjects({}).total / 100);
    const ids = Array.from({ length: pages }, (_, i) => data.listProjects({ page: i + 1, limit: 100 }).data).flat().map((p) => p.project_id);
    const id = ids.find((i) => data.projectOwners(data.findProject(i)!).length > 0 && !REPO_LIMITS[i]);
    if (!id) return context.skip(); // This site lists no GitHub accounts.
    const p = data.findProject(id)!;
    const owner = data.projectOwners(p)[0]!;
    store.owners = [{ login: owner, fetched_at: "2099-01-01T00:00:00Z", payload: { followers: 7, repos: [{ n: "a", s: 5, f: 1, l: "Rust", p: "2098-12-31T00:00:00Z", d: null }, { n: "b", s: 9, f: 0, l: null, p: null, d: "B" }] } }];
    await live.refreshGithub(data.projectOwners(p));
    expect(data.projectRepos(p)[0]).toMatchObject({ repos: 2, stars: 14, forks: 1, languages: ["Rust"], last_push: "2098-12-31T00:00:00Z", observed_at: "2099-01-01T00:00:00Z", top_repositories: [{ full_name: `${owner}/b`, stars: 9 }, { full_name: `${owner}/a`, stars: 5 }] });
  });
});
