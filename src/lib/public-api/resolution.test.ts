import { describe, expect, it } from "vitest";
import { resolveProject, ecosystemStats } from "../analyst/search";
import { findProject, projectSources, datasetMetadata, snapshotFreshness, SNAPSHOT_AT } from "./data";

describe("MCP project resolution and evidence", () => {
  it.each(["this-does-not-exist-9z", "qqqq-no-such-project", "zzzzzzzz", "xyzzy123", "aaaa"])("rejects unrelated query %s", input => {
    expect(resolveProject(input)).toBeUndefined();
  });
  it("resolves exact id before case-insensitive name", () => {
    expect(resolveProject("digital-asset")?.matched.kind).toBe("exact_id");
    expect(resolveProject("DIGITAL ASSET")?.doc.id).toBe("digital-asset");
    expect(resolveProject("DIGITAL ASSET")?.matched.kind).toBe("exact_name");
  });
  it("flags an unambiguous whole-name fuzzy match", () => {
    expect(resolveProject("Digital.Asset")?.matched).toEqual({ kind: "fuzzy", query: "Digital.Asset", resolved_id: "digital-asset" });
  });
  it("deduplicates Digital Asset GitHub evidence with verified precedence", () => {
    const project = findProject("digital-asset");
    if (!project) throw new Error("Missing Digital Asset fixture");
    const sources = projectSources(project).filter(row => row.url.replace(/\/$/, "") === "https://github.com/digital-asset");
    expect(sources).toHaveLength(1);
    expect(sources[0]?.evidence).toBe("verified-source");
  });
  it("reports MCP metadata as V2", () => {
    expect(datasetMetadata().api_version).toBe("2.0.0");
    expect(datasetMetadata().refresh).toContain("/v2/changes");
    expect(datasetMetadata("1.0.0").api_version).toBe("1.0.0");
  });
  it("marks observations older than one day stale", () => {
    if (!SNAPSHOT_AT) throw new Error("Snapshot timestamp missing");
    expect(snapshotFreshness(Date.parse(SNAPSHOT_AT) + 86401000).snapshot_stale).toBe(true);
    expect(snapshotFreshness(Date.parse(SNAPSHOT_AT) + 86400000).snapshot_stale).toBe(false);
  });
  it("labels whole-organisation footprints rather than Canton development", () => {
    const stats = ecosystemStats();
    expect(stats).not.toHaveProperty("top_github_by_stars");
    expect(stats.github_scope).toContain("not Canton-specific");
    expect(stats.top_github_organisation_footprints_by_stars.length).toBeGreaterThan(0);
  });
});
