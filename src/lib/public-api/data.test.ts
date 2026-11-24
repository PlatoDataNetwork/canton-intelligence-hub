import { describe, expect, it } from "vitest";
import { findProject, listProjects, projectActivity } from "./data";
import { readKey } from "./core";

describe("public API rules", () => {
  it("caps page size at 100", () => {
    expect(listProjects({ limit: 500 }).limit).toBe(100);
  });
  it("activity period window is 30 days", () => {
    const p = findProject(listProjects({}).data[0]!.project_id)!;
    const now = Date.UTC(2026, 10, 24);
    expect(projectActivity(p, "30d", now).since).toBe(new Date(now - 30 * 86400000).toISOString());
  });
  it("only accepts csk_ keys from x-api-key or bearer", () => {
    const k = "csk_" + "a".repeat(32);
    expect(readKey(new Request("http://x", { headers: { "x-api-key": k } }))).toBe(k);
    expect(readKey(new Request("http://x", { headers: { authorization: `Bearer ${k}` } }))).toBe(k);
    expect(readKey(new Request("http://x", { headers: { "x-api-key": "nope" } }))).toBeNull();
  });
});
