import { describe, expect, it } from "vitest";
import { NAV_GROUPS, NATIVE_PAGES, navKey } from "./nav";

describe("navKey", () => {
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

  it("places the Analytics block above the Signals & Events block", () => {
    const order = NAV_GROUPS.map(([g]) => g);
    expect(order.indexOf("Analytics")).toBeLessThan(order.indexOf("Signals & Events"));
    const events = NAV_GROUPS.find(([g]) => g === "Signals & Events")?.[1];
    const analytics = NAV_GROUPS.find(([g]) => g === "Analytics")?.[1];
    expect(events?.[0]).toEqual(["adoption", "Adoption"]);
    expect(NAV_GROUPS.find(([g]) => g === "Assistant")?.[1]?.[0]).toEqual(["feed", "Signals"]);
    expect(analytics?.[0]).toEqual(["divergence", "Divergence"]);
    expect(analytics).toContainEqual(["divergence", "Divergence"]);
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
