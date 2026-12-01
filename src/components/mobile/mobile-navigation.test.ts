import { describe, expect, it } from "vitest";
import { MOBILE_HEADER_ACTIONS, MOBILE_SHORTCUTS, mobileDestination, mobileShortcutActive } from "./mobile-navigation";

describe("limited mobile navigation", () => {
  it("limits header actions to Signals, Media, Index and the hamburger", () => {
    expect(MOBILE_HEADER_ACTIONS).toEqual(["media", "index", "menu", "signals"]);
    expect(MOBILE_HEADER_ACTIONS.filter((key) => key !== "menu")).toHaveLength(3);
  });
  it("provides exactly five distinct footer shortcuts", () => {
    expect(MOBILE_SHORTCUTS).toHaveLength(5);
    expect(new Set(MOBILE_SHORTCUTS).size).toBe(5);
  });
  it("keeps navigation in the current public or dashboard context", () => {
    expect(mobileDestination("signals", false)).toBe("/signals");
    expect(mobileDestination("signals", true)).toBe("/signals");
    expect(mobileDestination("research", true)).toBe("/research");
    expect(mobileDestination("registry", false)).toBe("/registry");
    expect(mobileDestination("agent", true)).toBeNull();
  });
  it("marks only the matching destination active, including article readers", () => {
    expect(mobileShortcutActive("signals", "/feed/example")).toBe(true);
    expect(mobileShortcutActive("signals", "/signals/example")).toBe(true);
    expect(mobileShortcutActive("signals", "/signal/example")).toBe(true);
    expect(mobileShortcutActive("home", "/index")).toBe(false);
    expect(mobileShortcutActive("registry", "/registry")).toBe(true);
  });
});