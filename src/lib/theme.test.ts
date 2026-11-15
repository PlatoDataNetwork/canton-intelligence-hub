import { describe, expect, it } from "vitest";
import { applyTheme, resolveTheme, THEME_BOOTSTRAP } from "./theme";

describe("saved theme policy", () => {
  it("defaults to dark without a saved preference", () => expect(resolveTheme(null)).toBe("dark"));
  it("retains saved light preference before hydration", () => {
    localStorage.setItem("ci-theme", "light");
    window.eval(THEME_BOOTSTRAP);
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
  it("retains saved dark preference", () => expect(resolveTheme("dark")).toBe("dark"));
  it("synchronizes class, attribute and persistence on switching", () => {
    applyTheme("dark");
    expect(localStorage.getItem("ci-theme")).toBe("dark");
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});