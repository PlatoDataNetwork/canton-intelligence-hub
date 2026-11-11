import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Content } from "@/dash/company";
import { Dashboard } from "@/dash/Dashboard";
import { DEFAULT_SCORECARD } from "@/dash/Intel";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function strategy(set: Set, content: Content = set.content) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={content} snapshot={set.data} />);
  act(() => {
    fireEvent.click(tab(r.container, "Intelligence"));
  });
  const rows = [...r.container.querySelectorAll("[aria-label='Liquidity scorecard'] tbody tr")].map(
    (tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent),
  );
  return { r, rows };
}

describe("liquidity scorecard is content", () => {
  it("COPR keeps its rows and its one stated value", () => {
    const { rows } = strategy(DATASETS.copr);
    expect(rows.map((x) => x[0])).toEqual([
      "20-day average volume",
      "20-day average $ volume",
      "Daily float turnover",
      "Institutional ownership",
      "Unpaid analysts covering",
      "Short interest",
      "StockTwits watchers",
      "IR alert sign-ups (program)",
      "Short share of volume (20d)",
      "Est. spread (high/low)",
    ]);
    expect(rows[4]).toEqual(["Unpaid analysts covering", "0", "1+", "Coverage list"]);
  });

  it("the default never states a value it cannot compute", () => {
    expect(DEFAULT_SCORECARD.every((r) => r.compute && r.value === undefined)).toBe(true);
    expect(DEFAULT_SCORECARD.some((r) => /analyst/i.test(r.measure))).toBe(false);
  });

  it("computes every measure the example lists, SNES's included", () => {
    const { rows } = strategy(DATASETS.example);
    const byName = Object.fromEntries(rows.map((x) => [x[0], x[1]]));
    for (const m of [
      "Median $ volume, 60 sessions",
      "Sessions to trade 100K shares",
      "Closes under the offer price",
      "Warrants outstanding",
      "Options outstanding",
    ])
      expect([m, byName[m]]).not.toEqual([m, "—"]);
  });
});

describe("strategy items", () => {
  it("render no stray punctuation for an empty title or measure, and key by position", () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const base = DATASETS.example.content;
    const content: Content = {
      ...base,
      intel: {
        ...base.intel,
        strategy: [
          {
            t: "Same",
            w: "now",
            why: "x",
            items: [
              ["", "Body without a title", ""],
              ["Twin", "One", "m"],
              ["Twin", "Two", "m"],
            ],
          },
          { t: "Same", w: "later", why: "y", items: [] },
        ],
      },
    };
    const { r } = strategy(DATASETS.example, content);
    const items = [...r.container.querySelectorAll(".phase li")].map((li) => li.textContent);
    expect(items[0]).toBe("Body without a title");
    expect(items).toHaveLength(3);
    expect(err.mock.calls.some((c) => String(c[0]).includes("same key"))).toBe(false);
  });
});

describe("peer fundamentals", () => {
  it("render one column per key, each figure carrying its period and source", () => {
    const { r } = strategy(DATASETS.example);
    const t = r.container.querySelector("[aria-label='Peer fundamentals']");
    expect(t).not.toBeNull();
    const heads = [...t!.querySelectorAll("th")].map((th) => th.textContent);
    expect(heads).toEqual(["Company", "Revenue", "Cash", "Debt", "Shares"]);
    const cell = t!.querySelector("tbody tr td.num");
    expect(cell?.getAttribute("title")).toMatch(/FY2025 · Annual report/);
  });
  it("stay hidden when no peer has them (COPR)", () => {
    const { r } = strategy(DATASETS.copr);
    expect(r.container.querySelector("[aria-label='Peer fundamentals']")).toBeNull();
  });
});

// SNES plans "sessions to move 100,000 shares" at 10% of volume; the template computed it at 100%, so two
// dashboards showed the same label for numbers ten times apart. The assumption is now a field, and printed.
describe("sessions to 100,000 shares", () => {
  const card = (participation?: number) =>
    strategy(DATASETS.example, {
      ...DATASETS.example.content,
      intel: {
        ...DATASETS.example.content.intel,
        scorecard: [
          {
            measure: "Sessions to 100k shares",
            compute: "sessionsTo100k",
            ...(participation ? { participation } : {}),
          },
        ],
      },
    }).rows[0]!;
  const num = (s: string | null | undefined) => Number(s!.replace(/[^\d.]/g, ""));

  it("assumes all of the volume when no participation is given", () => {
    const row = card();
    expect(row[3]).toBe("100,000 shares ÷ median daily volume, 60 sessions");
  });

  it("divides by the stated share of volume, and says so in the source", () => {
    const all = card();
    cleanup();
    const tenth = card(0.1);
    expect(tenth[3]).toBe("100,000 shares ÷ 10% of median daily volume, 60 sessions");
    expect(num(tenth[1])).toBeCloseTo(num(all[1]) * 10, 0);
  });
});
