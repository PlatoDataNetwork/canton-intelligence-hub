import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NAV_GROUPS, NAV_ICONS, NATIVE_PAGES, navKey } from "./nav";
import { SignalsIcon } from "../site/header-icons";

/** Shape attributes (path `d`, circle position/radius) that define an icon's artwork. */
function shapeMarks(markup: string): string[] {
  return [...markup.matchAll(/(?:d|cx|cy|r)="([^"]+)"/g)].map((m) => m[1] ?? "");
}

describe("navKey", () => {
  it("uses the new Signal address for the sidebar and article readers", () => {
    expect(NAV_GROUPS.flatMap(([, items]) => items)).toContainEqual(["signals", "Signals"]);
    expect(NATIVE_PAGES.has("signals")).toBe(true);
    expect(navKey("signals/example")).toBe("signals");
  });

  it("draws the sidebar Signals entry with the header's broadcast-waves icon", () => {
    expect(shapeMarks(renderToStaticMarkup(SignalsIcon))).toEqual(shapeMarks(NAV_ICONS["signals"] ?? ""));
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

  it("puts Developers directly under Ecosystem and keeps the requested analytics and funding pages", () => {
    const order = NAV_GROUPS.map(([g]) => g);
    expect(order).toEqual([
      "Ecosystem", "Developers", "Signals & Events", "Markets & Chain",
      "Research", "Assistant", "Data & API",
    ]);
    expect(NAV_GROUPS.find(([g]) => g === "Signals & Events")?.[1]).toEqual([
      ["signals", "Signals"], ["calendar", "Calendar"], ["social", "Social"], ["network/analytics", "Analytics"], ["x-data", "X Data"], ["company-intelligence", "IPX Data"],
    ]);
    expect(NAV_GROUPS.find(([g]) => g === 'Developers')?.[1]).toContainEqual(['dev-fund','Dev Fund']);
    expect(NATIVE_PAGES.has('dev-fund')).toBe(true);
    expect(navKey('dev-fund')).toBe('dev-fund');
  });

  it("keeps Methodology with Research and leaves Sources and API in Data & API", () => {
    const research = NAV_GROUPS.find(([g]) => g === "Research")?.[1] ?? [];
    const data = NAV_GROUPS.find(([g]) => g === "Data & API")?.[1] ?? [];
    expect(research).toContainEqual(["method", "Methodology"]);
    expect(data).toEqual([["coverage", "Sources"], ["api", "API & Data Export"], ["data-export", "Data Exports"], ["api-docs", "API Docs"]]);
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
