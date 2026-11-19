import { describe, expect, it } from "vitest";
import { navKey } from "./nav";

describe("navKey", () => {
  it("keeps the menu on Showcase while a company profile is open", () => {
    expect(navKey("research/spotlight-1a1z")).toBe("showcase");
    expect(navKey("research/showcase-1a1z")).toBe("showcase");
  });

  it("leaves genuine research articles on Research", () => {
    expect(navKey("research/rwa-settlement-cash")).toBe("research");
    expect(navKey("research")).toBe("research");
  });

  it("maps every other page to its own section", () => {
    expect(navKey("showcase")).toBe("showcase");
    expect(navKey("registry")).toBe("registry");
    expect(navKey("registry/blackrock")).toBe("registry");
    expect(navKey("backtest/2026")).toBe("index");
    expect(navKey("")).toBe("");
  });
});
