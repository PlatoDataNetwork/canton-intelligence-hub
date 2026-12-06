import { describe, expect, it } from "vitest";
import { datasetMetadata, findProject, listProjects, projectActivity, projectRepos } from "./data";
import { readKey } from "./core";

describe("public API rules", () => {
  it("caps page size at 100", () => {
    expect(listProjects({ limit: 500 }).limit).toBe(100);
  });
  it("activity period window is 30 days", () => {
    const first = listProjects({}).data[0];
    const p = first ? findProject(first.project_id) : undefined;
    if (!p) throw new Error("Missing project fixture");
    const now = Date.UTC(2026, 10, 24);
    expect(projectActivity(p, "30d", now).since).toBe(new Date(now - 30 * 86400000).toISOString());
  });
  it("includes Canton Signals in the 765-project public dataset", () => {
    expect(datasetMetadata().records.projects).toBe(765);
    expect(findProject("canton-signals")?.title).toBe("Canton Signals");
  });
  it("limits Canton Signals API repository data to the confirmed repository", () => {
    const p = findProject("canton-signals");
    if (!p) throw new Error("Missing Canton Signals fixture");
    const repos = projectRepos(p);
    expect(repos).toHaveLength(1);
    expect(repos[0]?.repos).toBe(1);
    expect(repos[0]?.top_repositories.map((r) => r.full_name)).toEqual(["PlatoDataNetwork/canton-intelligence-hub"]);
  });
  it("reads supplied keys from x-api-key or bearer for invalid-key classification", () => {
    const k = "csk_" + "a".repeat(32);
    expect(readKey(new Request("http://x", { headers: { "x-api-key": k } }))).toBe(k);
    expect(readKey(new Request("http://x", { headers: { authorization: `Bearer ${k}` } }))).toBe(k);
    expect(readKey(new Request("http://x", { headers: { "x-api-key": "nope" } }))).toBe("nope");
  });
});
