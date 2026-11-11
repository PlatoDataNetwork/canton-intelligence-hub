import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";
import { fmt } from "@/dash/lib";
import type { Data } from "@/dash/types";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// Everything here is scoped with within(section) and container queries. A whole-page getByRole costs
// about 13 s on a full dashboard, because Testing Library computes the accessible role of every node.
const sec = (set: Set) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  // Presence lives in the Reporting view since 1.5.0, behind its own tab.
  act(() => {
    fireEvent.click(tab(r.container, "Reporting"));
  });
  return r.container.querySelector("#r-presence") as HTMLElement;
};

const withChannels = (channels: Data["channels"], metrics: Data["metrics"]): Set => ({
  ...DATASETS.example,
  data: { ...DATASETS.example.data, channels, metrics },
});
const ch = (id: string, account: string, platform: string, followers: number | null) => ({
  ...DATASETS.example.data.channels[0]!,
  id,
  account,
  platform,
  followers,
});
const reading = (
  id: string,
  account: string,
  value: number,
  date: string,
  platform?: string,
  basis?: "public" | "restricted",
) => ({
  id,
  date,
  metric: "followers",
  account,
  value,
  source: "Read from the public profile",
  ...(platform ? { platform } : {}),
  ...(basis ? { basis } : {}),
});

describe("channel presence", () => {
  it("gives two channels on one handle their own figures, and no shared series", () => {
    // Martı's real shape: @martiturkiye on both Instagram and TikTok, each read once.
    const s = sec(
      withChannels(
        [ch("ig", "@martiturkiye", "Instagram", null), ch("tt", "@martiturkiye", "TikTok", null)],
        [
          reading("m1", "@martiturkiye", 256000, "2026-10-18", "Instagram", "public"),
          reading("m2", "@martiturkiye", 242300, "2026-10-18", "TikTok", "public"),
        ],
      ),
    );
    const tiles = [...s.querySelectorAll("[data-presence-accounts] .tile")].map((t) => ({
      v: t.querySelector(".v")?.textContent,
      plat: t.querySelector(".d")?.textContent,
    }));
    expect(tiles).toEqual([
      { v: fmt(256000), plat: "Instagram" },
      { v: fmt(242300), plat: "TikTok" },
    ]);
    // Two separate accounts, never one series of 242,300 -> 256,000.
    expect(within(s).getByText(/One reading, no trend yet/)).toBeTruthy();
  });

  it("says one reading is not a trend, and names the date", () => {
    const s = sec(
      withChannels(
        [ch("ig", "@a", "Instagram", null)],
        [reading("m1", "@a", 100, "2026-10-18", "Instagram", "public")],
      ),
    );
    expect(within(s).getByText(/One reading, no trend yet/)).toBeTruthy();
    expect(s.textContent).toContain("2026-10-18");
    // no fabricated movement
    expect(s.textContent).not.toMatch(/\+0\b/);
  });

  it("computes growth only once an account has a second reading", () => {
    const s = sec(
      withChannels(
        [ch("ig", "@a", "Instagram", null)],
        [
          reading("m1", "@a", 100, "2026-10-01", "Instagram", "public"),
          reading("m2", "@a", 150, "2026-10-18", "Instagram", "public"),
        ],
      ),
    );
    const row = [...s.querySelectorAll("table tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent),
    );
    expect(row).toEqual([["@a · Instagram", "+50", "+50.0%", "2026-10-01 to 2026-10-18"]]);
  });

  it("marks a reading a visitor cannot check, and leaves the others unmarked", () => {
    const s = sec(
      withChannels(
        [ch("li", "Co", "LinkedIn", null), ch("ig", "@a", "Instagram", null)],
        [
          reading("m1", "Co", 128453, "2026-10-18", "LinkedIn", "restricted"),
          reading("m2", "@a", 256000, "2026-10-18", "Instagram", "public"),
        ],
      ),
    );
    const marked = [...s.querySelectorAll("[data-presence-accounts] .tile")]
      .filter((t) => t.textContent?.includes("Not publicly checkable"))
      .map((t) => t.querySelector(".d")?.textContent);
    expect(marked).toEqual(["LinkedIn"]);
  });

  it("says so rather than showing nothing when a dashboard has no readings at all", () => {
    // COPR and QUCY today: channels listed, no follower data.
    const s = sec(
      withChannels([ch("ig", "@a", "Instagram", null), ch("li", "Co", "LinkedIn", null)], []),
    );
    expect(within(s).getByText(/No follower readings yet/)).toBeTruthy();
    expect(s.querySelectorAll("[data-presence-accounts] .tile")).toHaveLength(2);
  });

  it("gates the whole view away when a dashboard has nothing to report", () => {
    // COPR lists eight channels and has never been read, and has no wire report. A tab onto two empty
    // states reads as broken rather than as empty, so the view is not offered at all — and appears by
    // itself the moment a reading lands. The example has both, so it keeps its tab.
    for (const [name, set] of Object.entries(DATASETS)) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(set.today + "T12:00:00"));
      const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
      const tabs = [...r.container.querySelectorAll('[role="tab"]')].map((t) =>
        t.textContent?.trim(),
      );
      // Older snapshots predate reports/placements; the engine fills them in, the raw file may not.
      const expected =
        (set.data.metrics ?? []).some((m) => m.metric === "followers" && m.value != null) ||
        (set.data.reports ?? []).length > 0 ||
        (set.data.placements ?? []).length > 0;
      expect({ name, hasTab: tabs.includes("Reporting") }).toEqual({ name, hasTab: expected });
      cleanup();
    }
  });
});
