import { describe, expect, it } from "vitest";
import { MAIN_MENU_LINKS, MENU_TRAY_LINKS } from "./menu-navigation";

describe("hamburger navigation limits", () => {
  it("has exactly ten distinct main destinations", () => {
    expect(MAIN_MENU_LINKS).toHaveLength(10);
    expect(new Set(MAIN_MENU_LINKS.map((link) => link.to)).size).toBe(10);
  });
  it("keeps Developers and API in the separate tray, not the main menu", () => {
    expect(MENU_TRAY_LINKS).toEqual([
      { to: "/developers", label: "Developers" },
      { to: "/api-docs", label: "API" },
    ]);
    expect(MAIN_MENU_LINKS.some((link) => MENU_TRAY_LINKS.some((tray) => tray.to === String(link.to)))).toBe(false);
  });
});