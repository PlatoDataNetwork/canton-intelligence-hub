import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";
import { DataSchema } from "@/dash/schema";
import type { Data } from "@/dash/types";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// Real filings and public pages produce shapes the example never had (Martı, 2026-10-18).
const intel = (set: Set, patch: (d: Data) => Data) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const errors: string[] = [];
  vi.spyOn(console, "error").mockImplementation(
    (...a) => void errors.push(a.map(String).join(" ")),
  );
  const r = render(
    <Dashboard config={set.config} content={set.content} snapshot={patch(set.data)} />,
  );
  act(() => {
    fireEvent.click(tab(r.container, "Intelligence"));
  });
  return { r, errors };
};
const withMeta = (d: Data, meta: Partial<Data["intel"][number]>): Data => ({
  ...d,
  intel: d.intel.map((m, i) => (i ? m : { ...m, ...meta })),
});

describe("shapes real issuers produce", () => {
  it("draws two option tranches at one strike as two rows, without a key collision", () => {
    // Martı: 333,931 options under the 2020 Plan and 67,112 under the 2023 Plan, both at $1.74.
    const { r, errors } = intel(DATASETS.example, (d) =>
      withMeta(d, {
        options: [
          [1.74, 333931],
          [1.74, 67112],
        ],
      }),
    );
    expect(errors.filter((e) => e.includes("same key"))).toEqual([]);
    const cap = r.container.querySelector("[data-module='capital']")!;
    const label = cap
      .querySelector("svg[aria-label*='$1.74 options']")!
      .getAttribute("aria-label")!;
    expect(label.match(/\$1\.74 options/g)).toHaveLength(2);
  });

  it("accepts and shows a StockTwits message with no follower count", () => {
    // Only the JSON API (behind a bot challenge) carries followers; the public page does not.
    const social = DATASETS.example.data.social.map((s) =>
      s.messages
        ? {
            ...s,
            messages: s.messages.map(({ followers: _f, ...m }) => ({
              ...m,
              text: "plain-message-xq",
            })),
          }
        : s,
    );
    const data = { ...DATASETS.example.data, social } as Data;
    expect(DataSchema.safeParse(data).success).toBe(true);
    const { r } = intel(DATASETS.example, () => data);
    const box = [...r.container.querySelectorAll(".m")].find((m) =>
      m.textContent?.includes("plain-message-xq"),
    );
    expect(box).toBeTruthy();
    expect(box!.textContent).not.toContain("followers");
    expect(box!.textContent).not.toContain("NaN");
  });
});

describe("dated capital figures", () => {
  it("shows a capital row's as-of date apart from its source", () => {
    const { r } = intel(DATASETS.example, (d) => d);
    const tile = [...r.container.querySelectorAll("[data-module='capital'] .tile")].find(
      (t) => t.querySelector(".d")?.textContent === "Cash",
    )!;
    expect(tile.querySelector("[data-asof]")?.textContent).toBe("As of Jun 30, 2026");
    expect(tile.textContent).toContain("10-Q (example)");
  });

  it("builds a dated Debt row from structured financials", () => {
    const { r } = intel(DATASETS.example, (d) =>
      withMeta(d, {
        capital: [],
        financials: { debt: 25_600_000, debtAsOf: "2026-07-07", source: "10-Q" },
      }),
    );
    const tile = [...r.container.querySelectorAll("[data-module='capital'] .tile")].find(
      (t) => t.querySelector(".d")?.textContent === "Debt",
    )!;
    expect(tile.querySelector(".v")?.textContent).toBe("$25.6M");
    expect(tile.querySelector("[data-asof]")?.textContent).toBe("As of Jul 7, 2026");
  });
});
