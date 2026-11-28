import { describe, expect, it } from "vitest";
import { NAV_GROUPS, NATIVE_PAGES, navKey } from "./nav";

describe("navKey", () => {
  it("uses the new Signal address for the sidebar and article readers", () => {
    expect(NAV_GROUPS.flatMap(([, items]) => items)).toContainEqual(["signal", "Signals"]);
    expect(NATIVE_PAGES.has("signal")).toBe(true);
    expect(navKey("signal/example")).toBe("signal");
  });
  it("keeps the menu on Showcase while a company profile is open", () => {
    expect(navKey("research/spotlight-1a1z")).toBe("showcase");
    expect(navKey("research/showcase-1a1z")).toBe("showcase");
  });

  it("lists the Analyst in the sidebar and keeps it active on its own page", () => {
    expect(NAV_GROUPS.flatMap(([, items]) => items)).toContainEqual(["analyst", "Analyst"]);
    expect(NATIVE_PAGES.has("analyst")).toBe(true);
    expect(navKey("analyst")).toBe("analyst");
    expect(navKey("analyst?x=1")).toBe("analyst");
  });

  it("leaves genuine research articles on Research", () => {
    expect(navKey("research/rwa-settlement-cash")).toBe("research");
    expect(navKey("research")).toBe("research");
  });

  it("puts Developers directly under Ecosystem and keeps every group even, except Signals & Events", () => {
    const order = NAV_GROUPS.map(([g]) => g);
    expect(order).toEqual([
      "Ecosystem", "Developers", "Signals & Events", "Markets & Chain",
      "Research", "Assistant", "Data & API",
    ]);
    // Intelligence was turned off in the menu, so Signals & Events holds three
    // items; every other group stays even.
    expect(NAV_GROUPS.find(([g]) => g === "Signals & Events")?.[1]).toEqual([
      ["signal", "Signals"], ["calendar", "Calendar"], ["community", "Community"],
    ]);
    for (const [group, items] of NAV_GROUPS) {
      if (group === "Signals & Events") continue;
      expect(items.length % 2, `${group} has ${items.length} items`).toBe(0);
    }
  });

  it("keeps Methodology with Research and leaves Sources and API in Data & API", () => {
    const research = NAV_GROUPS.find(([g]) => g === "Research")?.[1] ?? [];
    const data = NAV_GROUPS.find(([g]) => g === "Data & API")?.[1] ?? [];
    expect(research).toContainEqual(["method", "Methodology"]);
    expect(data).toEqual([["coverage", "Sources"], ["api", "API"]]);
  });

  it("maps every other page to its own section", () => {
    expect(navKey("showcase")).toBe("showcase");
    expect(navKey("registry")).toBe("registry");
    expect(navKey("registry/blackrock")).toBe("registry");
    expect(navKey("backtest/2026")).toBe("index");
    expect(navKey("")).toBe("");
  });
});

import { navKey as nk } from "./nav";
describe("asset pages", () => { it("highlight the CIPX Index menu", () => { expect(nk("asset/chainlink")).toBe("index"); }); });
