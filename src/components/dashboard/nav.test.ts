import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES, navGroupForKey, navKey } from "./nav";
import { SignalsIcon } from "../site/header-icons";

/** Shape attributes (path `d`, circle position/radius) that define an icon's artwork. */
function shapeMarks(markup: string): string[] {
  return [...markup.matchAll(/(?:d|cx|cy|r)="([^"]+)"/g)].map((m) => m[1] ?? "");
}

describe("navKey", () => {
  it("uses the new Signal address for the sidebar and article readers", () => {
    expect(NAV_GROUPS.flatMap(([, items]) => items)).toContainEqual(["signal", "Signals"]);
    expect(NATIVE_PAGES.has("signal")).toBe(true);
    expect(navKey("signal/example")).toBe("signal");
  });

  it("draws the sidebar Signals entry with the header's broadcast-waves icon", () => {
    expect(shapeMarks(renderToStaticMarkup(SignalsIcon))).toEqual(shapeMarks(NAV_ICONS["signal"] ?? ""));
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

  it("groups related destinations into evenly sized contextual sections", () => {
    expect(NAV_GROUPS).toEqual([
      ["Ecosystem & Participation", [["", "Overview"], ["registry", "Registry"], ["showcase", "Showcase"], ["rewards", "Rewards"]]],
      ["Network & Adoption", [["universe", "Galaxy"], ["graph", "MindMap"], ["network", "Graph"], ["explorer", "Explorer"], ["validators", "Validators"], ["adoption", "Adoption"]]],
      ["Signals & Community", [["signal", "Signals"], ["calendar", "Calendar"], ["social", "Social"], ["coverage", "Sources"]]],
      ["Markets & Analytics", [["index", "CIPX Index"], ["seo", "Analytics"]]],
      ["Developers", [["developers", "Developers"], ["github", "GitHub"], ["divergence", "Divergence"], ["roadmap", "Roadmap"]]],
      ["Research & Media", [["research", "Research"], ["whitepapers", "Whitepapers"], ["method", "Methodology"], ["deepdive", "DeepDive"], ["deck", "Deck"], ["teaser", "Teaser"]]],
      ["Agent & API", [["analyst", "Analyst"], ["api", "API"]]],
    ]);
    for (const [group, items] of NAV_GROUPS) {
      expect(items.length % 2, `${group} has an even number of items`).toBe(0);
    }
    const destinations = NAV_GROUPS.flatMap(([, items]) => items.map(([key]) => key));
    expect(new Set(destinations).size).toBe(destinations.length);
  });

  it("opens the section containing the active destination", () => {
    expect(navGroupForKey("signal")).toBe("Signals & Community");
    expect(navGroupForKey("index")).toBe("Markets & Analytics");
    expect(navGroupForKey("api")).toBe("Agent & API");
    expect(navGroupForKey("")).toBe("Ecosystem & Participation");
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
