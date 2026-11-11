import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";

import { DATASETS } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A rolling period ("Last 90 days") resolves against the latest bar in the data, never the viewer's
// clock: the same data rendered years later shows the same window.
describe("rolling periods", () => {
  it.each(["2026-10-16T12:00:00", "2030-01-01T12:00:00"])(
    "end at the latest bar (clock %s)",
    (now) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(now));
      const s = DATASETS.example;
      const last = s.data.market.find((m) => m.id === s.config.market.main)!.rows.at(-1)![0];
      expect(last).toBe("2026-10-15");
      const r = render(<Dashboard config={s.config} content={s.content} snapshot={s.data} />);
      act(() => {
        fireEvent.click(tab(r.container, "Intelligence"));
      });
      const row = [...r.container.querySelectorAll("[aria-label='By period'] tbody tr")].find(
        (tr) => tr.textContent?.includes("Last 90 days"),
      );
      expect(row?.textContent).toContain("Jul 18 2026 – Oct 15 2026");
    },
  );
});
