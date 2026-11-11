/**
 * "No empty space": render all three views with a dataset and list every module that falls back to its
 * empty state. The example dataset must fill every module. COPR, the reference, may only show the empty
 * states listed in KNOWN_COPR_GAPS (each one is reported in docs/inventory.md and the README).
 */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";

import gaps from "@/dashboard.gaps.json";
import brandGaps from "../../examples/brand/dashboard.gaps.json";
import coprGaps from "../../examples/copr/dashboard.gaps.json";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

/** Every module a finished dashboard shows, by section id or data-module (docs/parity-checklist.md). */
export const MODULES = {
  campaign: [
    "overview",
    "release",
    "schedule",
    "content",
    "social",
    "investors",
    "backlinks",
    "outreach",
    "narrative",
    "intake",
  ],
  calendar: ["calendar", "month", "next", "mix"],
  // The AI Search view switches sections through its own rail, so one render shows one section.
  // It is checked as the single module it is, the way the Rebranding and Documents views are.
  aisearch: ["aisearch"],
  report: ["reporting", "report", "presence"],
  site: ["website", "site"],
  intel: [
    "intelligence",
    "i-market",
    "i-events",
    "i-pr",
    "periods",
    "i-peers",
    "i-social",
    "chatter",
    "i-supply",
    "capital",
    "catalogue",
    "samples",
    "partners",
    "i-company",
    "timeline",
    "risks",
    "i-strategy",
  ],
};

/**
 * The nine Intelligence modules that exist only because the subject is a listed issuer. A brand, band,
 * estate or private company has no security, so these have no subject at all — not "no data yet" — and
 * `config.company.issuer: false` leaves them out instead of rendering nine permanent empty states
 * (1.6.0).
 *
 * This list is written here, not derived from the render or from the config, so the test states what
 * the variant means rather than agreeing with whatever the code does (docs/inventory.md, "A module's
 * name is not its location").
 */
export const ISSUER_ONLY = [
  "i-market",
  "i-events",
  "i-pr",
  "periods",
  "i-peers",
  "i-social",
  "chatter",
  "i-supply",
  "capital",
];

/** Modules that render only where the data gives them a subject, on either variant. */
export const WHEN_DATA = ["catalogue", "samples", "partners"];

/** COPR's empty states, also reported in docs/inventory.md and the README. */
export const KNOWN_COPR_GAPS = coprGaps;

function where(el: Element) {
  const m = el.closest("[data-module]")?.getAttribute("data-module");
  const s = el.closest("section[id]")?.id;
  return m && m !== s ? m : s || m || "page";
}

function emptyStates(root: HTMLElement) {
  return [...root.querySelectorAll(".empty")].map((e) => {
    const title = e.querySelector("b")?.textContent || e.textContent?.trim().slice(0, 60);
    return `${where(e)}: ${title}`;
  });
}

function renderSet(set: Set) {
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  const campaign = emptyStates(r.container);
  const cMissing = MODULES.campaign.filter(
    (id) => !r.container.querySelector(`#${id}, [data-module="${id}"]`),
  );
  // A gated view that is off has no tab, so there is no view to walk and nothing there to report as
  // empty or missing. Asked of the rendered tab bar rather than of the data, so the walk follows what
  // a viewer can actually reach.
  const tabNames = [...r.container.querySelectorAll('[role="tab"]')].map((t) =>
    t.textContent?.trim(),
  );
  const hasCalendar = tabNames.includes("Calendar");
  const hasReporting = tabNames.includes("Reporting");
  const hasSite = tabNames.includes("Website");
  let calEmpty: string[] = [];
  let calMissing: string[] = [];
  if (hasCalendar) {
    act(() => {
      fireEvent.click(tab(r.container, "Calendar"));
    });
    calEmpty = emptyStates(r.container);
    // The Calendar view's sections carry the #c- prefix; the ids above are the bare names.
    calMissing = MODULES.calendar.filter(
      (id) => !r.container.querySelector(`#${id}, #c-${id}, [data-module="${id}"]`),
    );
  }
  let report: string[] = [];
  let rMissing: string[] = [];
  if (hasReporting) {
    act(() => {
      fireEvent.click(tab(r.container, "Reporting"));
    });
    report = emptyStates(r.container);
    // Reporting's sections carry the #r- prefix; the ids above are the bare names.
    rMissing = MODULES.report.filter(
      (id) => !r.container.querySelector(`#${id}, #r-${id}, [data-module="${id}"]`),
    );
  }
  let siteEmpty: string[] = [];
  let sMissing: string[] = [];
  if (hasSite) {
    act(() => {
      fireEvent.click(tab(r.container, "Website"));
    });
    siteEmpty = emptyStates(r.container);
    // The Website view's sections carry the #w- prefix; the ids above are the bare names.
    sMissing = MODULES.site.filter(
      (id) => !r.container.querySelector(`#${id}, #w-${id}, [data-module="${id}"]`),
    );
  }
  let aiEmpty: string[] = [];
  let aMissing: string[] = [];
  if (tabNames.includes("Web Audit")) {
    act(() => {
      fireEvent.click(tab(r.container, "Web Audit"));
    });
    aiEmpty = emptyStates(r.container);
    aMissing = MODULES.aisearch.filter(
      (id) => !r.container.querySelector(`#${id}, #a-${id}, [data-module="${id}"]`),
    );
  }
  act(() => {
    fireEvent.click(tab(r.container, "Intelligence"));
  });
  const intel = emptyStates(r.container);
  const has = (id: string) => !!r.container.querySelector(`#${id}, [data-module="${id}"]`);
  // A non-issuer is expected to be missing exactly the security modules, and a dashboard without a
  // given collection to be missing exactly that module. Everything else is on the page either way.
  // A snapshot written before a collection existed has no key at all; `complete()` fills it with an
  // empty list at runtime, so the page is fine and only this harness sees the raw JSON.
  const issuer = set.config.company.issuer !== false;
  const hasRows = (c: "catalogue" | "samples" | "partners") => (set.data[c]?.length ?? 0) > 0;
  const expected = MODULES.intel.filter(
    (id) =>
      (issuer || !ISSUER_ONLY.includes(id)) &&
      (!WHEN_DATA.includes(id) || hasRows(id as "catalogue" | "samples" | "partners")),
  );
  const iMissing = expected.filter((id) => !has(id));
  // The other half of the gate, asserted rather than assumed: a module with no subject is absent, not
  // quietly rendered empty.
  const unexpected = MODULES.intel.filter((id) => !expected.includes(id) && has(id));
  return {
    empty: [...campaign, ...calEmpty, ...report, ...siteEmpty, ...aiEmpty, ...intel],
    missing: [...cMissing, ...calMissing, ...rMissing, ...sMissing, ...aMissing, ...iMissing],
    unexpected,
  };
}

describe("no empty modules", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    localStorage.clear();
    location.hash = "";
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("the example dataset fills every module of every view", () => {
    const { empty, missing, unexpected } = renderSet(DATASETS.example);
    expect(missing).toEqual([]);
    expect(unexpected).toEqual([]);
    expect(empty).toEqual([]);
  });

  it("the active dataset in src/ renders every module, and lists each empty state it shows", () => {
    // A real company's dashboard records every empty state it cannot fill yet in
    // src/dashboard.gaps.json (and in its build report). Fill the data, then remove the line.
    const { empty, missing, unexpected } = renderSet(DATASETS.active);
    expect(missing).toEqual([]);
    expect(unexpected).toEqual([]);
    expect(empty).toEqual(gaps);
  });

  it("COPR shows only its known, reported gaps", () => {
    const { empty, missing, unexpected } = renderSet(DATASETS.copr);
    expect(missing).toEqual([]);
    expect(unexpected).toEqual([]);
    expect(empty).toEqual(KNOWN_COPR_GAPS);
  });

  it("the non-issuer example fills every module it has a subject for, and shows no market module", () => {
    const { empty, missing, unexpected } = renderSet(DATASETS.brand);
    expect(missing).toEqual([]);
    // Stated the other way round as well, so the list cannot quietly shrink: every security module is
    // off the page, and nothing in its place is empty.
    expect(unexpected).toEqual([]);
    expect(empty).toEqual(brandGaps);
  });
});
