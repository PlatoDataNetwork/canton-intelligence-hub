import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";
import { fmt, pct, publicHref } from "@/dash/lib";
import type { Data } from "@/dash/types";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const set = DATASETS.example;
const rep0 = set.data.reports[0]!;
const page = (patch: (d: Data) => Data = (d) => d) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(
    <Dashboard config={set.config} content={set.content} snapshot={patch(set.data)} />,
  );
  act(() => {
    fireEvent.click(tab(r.container, "Reporting"));
  });
  return { r, sec: () => r.container.querySelector("[data-module='report']")! };
};
const tiles = (sec: Element) =>
  Object.fromEntries(
    [...sec.querySelectorAll("[data-report-kpis] .tile")].map((t) => [
      t.querySelector(".d")!.textContent,
      [t.querySelector(".v")!.textContent, t.querySelector(".c")!.textContent],
    ]),
  );
const withReport = (patch: Partial<Data["reports"][number]>) => (d: Data) => ({
  ...d,
  reports: d.reports.map((r, i) => (i ? r : { ...r, ...patch })),
});

describe("campaign report", () => {
  it("shows every figure it has, counting what the placement rows allow", () => {
    const { sec } = page();
    const rows = set.data.placements;
    const k = tiles(sec());
    expect(k["Publishers"]![0]).toBe(fmt(rows.length));
    expect(k["Combined reach, listed publishers"]![0]).toBe(
      fmt(rows.reduce((a, p) => a + (p.reach ?? 0), 0)),
    );
    const w = rep0.wire!;
    expect(k["Placements reported"]![0]).toBe(
      fmt(w.placements!.full! + w.placements!.headline! + w.placements!.social!),
    );
    expect(k["Release views"]).toEqual([
      fmt(w.views!.total!),
      `${fmt(w.views!.unique!)} unique · ${fmt(w.views!.search!)} from search`,
    ]);
    expect(k["Link clicks"]).toEqual([fmt(w.clicks!), `${pct(w.ctr!)} click-through`]);
    expect(k["Paid impressions"]![0]).toBe(fmt(rep0.paid!.total!));
    expect(
      sec().querySelectorAll("table[aria-label='Publishers that ran the release'] tbody tr"),
    ).toHaveLength(rows.length);
  });

  it("filters the publisher table by placement type", () => {
    const { r, sec } = page();
    act(() => {
      // Scoped to the section: getByRole over the whole dashboard computes roles for every node, and
      // under a loaded test run that took 13 s here and timed out at 30 s on MVIS.
      fireEvent.click(within(sec() as HTMLElement).getByRole("button", { name: "Headline" }));
    });
    const n = set.data.placements.filter((p) => p.type === "Headline").length;
    expect(
      sec().querySelectorAll("table[aria-label='Publishers that ran the release'] tbody tr"),
    ).toHaveLength(n);
  });

  it("offers the downloads from the dashboard's own public/, and loads screenshots lazily", () => {
    const { sec } = page();
    const a = sec().querySelector("[data-report-docs] a[download]")!;
    expect(a.getAttribute("href")).toBe(publicHref(rep0.docs![0]!.file));
    expect(a.getAttribute("href")).toMatch(/\/reports\/q4\/placements\.csv$/);
    // Screenshots only: `.favi` is the decorative domain icon beside each site's hostname (1.11.0),
    // which is also an <img> and would otherwise be counted as a screenshot.
    const imgs = [...sec().querySelectorAll("[data-report-paid] img:not(.favi)")];
    expect(imgs.length).toBe(
      rep0.paid!.sites!.filter((s) => s.shot).length + (rep0.paid!.shots?.length ?? 0),
    );
    expect(imgs.every((i) => i.getAttribute("loading") === "lazy")).toBe(true);
  });

  it("renders without documents, leaving no hole: the rail keeps its other panels", () => {
    const { sec } = page(withReport({ docs: [] }));
    expect(sec().querySelector("[data-report-docs]")).toBeNull();
    expect(sec().querySelector("[data-report-live]")).not.toBeNull();
    const bare = page(withReport({ docs: [], live: [] }));
    expect(bare.sec().querySelectorAll(".grid2 .rail").length).toBeGreaterThan(0);
    expect(bare.sec().textContent).toContain(rep0.source);
  });

  it("never renders a link that carries a token, or a file from Lovable's asset store", () => {
    const { r } = page(
      withReport({
        live: [
          {
            domain: "wire.example",
            url: "https://wire.example/report?id=1&token=abc123",
            reach: 1,
          },
        ],
        docs: [{ title: "Lovable copy", file: "/__l5e/assets-v1/abc/report.pdf", kind: "PDF" }],
      }),
    );
    const hrefs = [...r.container.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")!);
    expect(hrefs.filter((h) => /token=|__l5e/.test(h))).toEqual([]);
    expect(r.container.textContent).toContain("wire.example");
    expect(r.container.textContent).toContain("Lovable copy");
  });

  it("belongs to its campaign: another campaign shows the empty state", () => {
    const { r, sec } = page();
    const other = set.data.campaigns.find((c) => c.id !== rep0.campaign)!;
    act(() => {
      fireEvent.click(
        tab(r.container.querySelector("nav[aria-label='Campaign']")!, new RegExp(other.name)),
      );
    });
    expect(sec().querySelector("[data-report-kpis]")).toBeNull();
    expect(sec().textContent).toContain("No campaign report yet");
  });
});

// Every dataset, the active one included: no stored URL carries a credential. A link that needs a token
// does not belong on a public page (SNES's live report link carried ?token=).
describe.each(Object.entries(DATASETS))("no tokenised URL in dataset %s", (_n, s: Set) => {
  it("has none", () => {
    const urls = JSON.stringify(s.data).match(/https?:\/\/[^"\s]+/g) ?? [];
    expect(
      urls.filter((u) =>
        /[?&#](token|access_token|api_key|apikey|sig|signature|secret|password)=/i.test(u),
      ),
    ).toEqual([]);
  });
});

// Fields SNES's real report carries (checked against Lovable's implementation on SNES's branch):
// reach.visits, views.search, an earlier cut of the report, and a campaign-level screenshot.
describe("campaign report: the rest of a real wire report", () => {
  const w = rep0.wire!;

  it("shows the reach the service reports, with the outlets' monthly visits", () => {
    const k = tiles(page().sec());
    expect(k["Reach, as reported"]).toEqual([
      fmt(w.reach!.full! + w.reach!.headline!),
      `${fmt(w.reach!.visits!)} monthly visits to those outlets`,
    ]);
    expect(k["Release views"]![1]).toBe(
      `${fmt(w.views!.unique!)} unique · ${fmt(w.views!.search!)} from search`,
    );
  });

  it("sets the release-night cut beside the final figures", () => {
    const rows = [...page().sec().querySelectorAll("[data-report-early] tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent),
    );
    expect(rows).toContainEqual(["Views", fmt(w.early!.total!), fmt(w.views!.total!)]);
    expect(rows).toContainEqual(["Link clicks", fmt(w.early!.clicks!), fmt(w.clicks!)]);
  });

  it("shows a screenshot that belongs to the campaign rather than one site", () => {
    const a = page().sec().querySelector("[data-report-campaign-shots] a")!;
    expect(a.getAttribute("href")).toBe(publicHref(rep0.paid!.shots![0]!.shot));
    expect(a.querySelector("img")!.getAttribute("loading")).toBe("lazy");
  });

  it("searches the publisher list by name, site or country", () => {
    const { r, sec } = page();
    act(() => {
      fireEvent.change(
        within(sec() as HTMLElement).getByRole("searchbox", { name: "Search publishers" }),
        {
          target: { value: "canada" },
        },
      );
    });
    const n = set.data.placements.filter((p) => p.country === "Canada").length;
    expect(n).toBeGreaterThan(0);
    expect(
      sec().querySelectorAll("table[aria-label='Publishers that ran the release'] tbody tr"),
    ).toHaveLength(n);
  });
});

describe("campaign report: readers by country and the device split", () => {
  const w = rep0.wire!;
  it("shows readers by country as reported, apart from publishers by country", () => {
    const sec = page().sec();
    expect(sec.querySelector("[data-report-readers]")!.textContent).toContain("As reported");
    const label = sec.querySelector("[data-report-readers] svg")!.getAttribute("aria-label")!;
    expect(label).toContain(`${w.countries![0]![0]}: ${fmt(w.countries![0]![1])}`);
  });
  it("stacks mobile on desktop views and totals both", () => {
    const desktop = w.byDay!.reduce((a, d) => a + d[1], 0),
      mobile = w.byDay!.reduce((a, d) => a + (d[2] ?? 0), 0);
    expect(page().sec().querySelector("[data-report-devices]")!.textContent).toContain(
      `${fmt(desktop)} desktop, ${fmt(mobile)} mobile`,
    );
  });
});

describe("campaign report: no empty rail", () => {
  it("falls back to the source when the right rail has nothing else to show", () => {
    const { sec } = page(
      withReport({
        paid: { ...rep0.paid!, sites: [rep0.paid!.sites![0]!] },
        wire: { ...rep0.wire!, early: undefined },
        docs: [],
      }),
    );
    const rails = [...sec().querySelectorAll(".grid2")].at(-1)!.querySelectorAll(":scope > .rail");
    expect(rails).toHaveLength(2);
    expect(rails[1]!.children.length).toBeGreaterThan(0);
    expect(rails[1]!.textContent).toContain(rep0.source);
  });
});
