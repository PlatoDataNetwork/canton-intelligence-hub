import { describe, expect, it } from "vitest";
import { MENU_LINKS, MENU_SECTIONS } from "./menu-navigation";

describe("website menu", () => {
  it("lists every destination exactly once", () => {
    expect(new Set(MENU_LINKS.map((link) => link.to)).size).toBe(MENU_LINKS.length);
    expect(new Set(MENU_LINKS.map((link) => link.label)).size).toBe(MENU_LINKS.length);
  });
  it("groups links into four labelled sections, none empty", () => {
    expect(MENU_SECTIONS.map((s) => s.label)).toEqual(["Explore", "Read & watch", "Build", "Canton Signals"]);
    for (const section of MENU_SECTIONS) expect(section.links.length).toBeGreaterThan(0);
  });
  it("keeps Developers and API together under Build", () => {
    expect(MENU_SECTIONS.find((s) => s.label === "Build")?.links.map((l) => l.to)).toEqual(["/developers", "/api"]);
  });
});

describe("website menu icons", () => {
  it("gives every link a drawn icon", () => {
    for (const link of MENU_LINKS) expect(link.icon).toMatch(/<(path|circle|rect)\b/);
  });
});
