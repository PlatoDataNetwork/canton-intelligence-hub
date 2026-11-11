/* The stored-view clamp must be general: a stored preference pointing at a view that is not currently
   available falls back to Campaign, whichever view it is. Before 1.8.0 this was a special case for
   Reporting alone, which is correct for one gated view and silently wrong for the next. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/dash/Dashboard";
import { DATASETS } from "@/test/datasets";

const tabs = (c: HTMLElement) =>
  [...c.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());
const selected = (c: HTMLElement) =>
  [...c.querySelectorAll('[role="tab"]')]
    .find((t) => t.getAttribute("aria-selected") === "true")
    ?.textContent?.trim();

describe("the stored view falls back when its tab is gone", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    localStorage.clear();
    location.hash = "";
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("a stored Website view on a dashboard with no site lands on Campaign", () => {
    const set = DATASETS.copr; // no sites, no reporting
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    localStorage.setItem(`${set.config.key}-view`, "site");
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    expect(tabs(r.container)).not.toContain("Website");
    expect(selected(r.container)).toBe("Campaign");
  });

  it("a stored Reporting view on a dashboard with nothing to report lands on Campaign", () => {
    const set = DATASETS.copr;
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    localStorage.setItem(`${set.config.key}-view`, "report");
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    expect(tabs(r.container)).not.toContain("Reporting");
    expect(selected(r.container)).toBe("Campaign");
  });

  it("a stored Website view is honoured where there is a site", () => {
    const set = DATASETS.brand;
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    localStorage.setItem(`${set.config.key}-view`, "site");
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    expect(tabs(r.container)).toContain("Website");
    expect(selected(r.container)).toBe("Website");
  });
});

describe("the Website view serves the site rather than describing it", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    localStorage.clear();
    location.hash = "";
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders the site in an iframe when the row carries an embed", () => {
    const set = DATASETS.brand;
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    localStorage.setItem(`${set.config.key}-view`, "site");
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    const frame = r.container.querySelector("#w-site iframe");
    expect(frame).not.toBeNull();
    // Same-origin, served from this dashboard's own public/ — not a third-party page.
    expect(frame?.getAttribute("src")?.startsWith("/")).toBe(true);
  });
});

/* 1.8.0 added three optional brand hooks on the mark and the Website hash. Each is off unless config sets
   it, so the default dashboard keeps COPR's single pattern; these prove both sides of each switch. */
describe("the optional mark and site-hash config", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    localStorage.clear();
    location.hash = "";
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  // The engine scrolls a section anchor into view on mount; jsdom has no scrollIntoView, so these tests
  // (the only ones here that render with a hash set) stub it.
  beforeEach(() => {
    Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  });

  const draw = (config: unknown) => {
    const set = DATASETS.brand;
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    return render(
      <Dashboard config={config as typeof set.config} content={set.content} snapshot={set.data} />,
    );
  };

  it("without markHref the mark stays inside the brand link", () => {
    const set = DATASETS.brand;
    const r = draw(set.config);
    expect(r.container.querySelector(".markl")).toBeNull();
    expect(r.container.querySelector(".brand .mark")).not.toBeNull();
  });

  it("with markHref the mark is its own link beside the brand, never nested", () => {
    const set = DATASETS.brand;
    const r = draw({ ...set.config, markHref: "https://example.com/" });
    const link = r.container.querySelector("a.markl");
    expect(link?.getAttribute("href")).toBe("https://example.com/");
    expect(link?.getAttribute("target")).toBe("_blank");
    // An anchor inside an anchor is invalid HTML and the browser unnests it, so the mark must leave
    // the brand link rather than sit in it with its own href.
    expect(r.container.querySelector(".brand .mark")).toBeNull();
    expect(r.container.querySelector("a.markl a")).toBeNull();
  });

  it("markFont puts the display face on the first tile only", () => {
    const set = DATASETS.brand;
    const r = draw({
      ...set.config,
      markFont: { family: "Shrikhand", url: "https://fonts.example/css" },
    });
    const tiles = [...r.container.querySelectorAll(".mark span")];
    expect(tiles.length).toBeGreaterThan(1);
    expect(tiles[0]?.getAttribute("style")).toContain("Shrikhand");
    for (const t of tiles.slice(1))
      expect(t.getAttribute("style") ?? "").not.toContain("Shrikhand");
  });

  it("a renamed site hash selects the Website view, and #website still does", () => {
    const set = DATASETS.brand;
    const cfg = { ...set.config, siteHash: "#koolweb" };
    location.hash = "#koolweb";
    expect(selected(draw(cfg).container)).toBe("Website");
    cleanup();
    // The old hash stays an alias, so links written before the rename still land.
    location.hash = "#website";
    expect(selected(draw(cfg).container)).toBe("Website");
  });

  it("a renamed hash does not stop section anchors working", () => {
    const set = DATASETS.brand;
    location.hash = "#w-site";
    expect(selected(draw({ ...set.config, siteHash: "#koolweb" }).container)).toBe("Website");
  });
});
