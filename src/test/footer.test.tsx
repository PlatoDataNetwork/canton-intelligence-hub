import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const footer = (set: Set, view: "Campaign" | "Intelligence") => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  act(() => {
    fireEvent.click(tab(r.container, view));
  });
  return r.container.querySelector("footer")!.textContent!;
};

// A content field that renders nowhere is the same class as a stripped key. footer.sources showed only
// when no data had an update time, which never happens, and a generic sources line took its place; the
// disclaimers showed only on Campaign, so SNES's required editorial caveat was missing from Intelligence.
describe.each(Object.entries(DATASETS))("footer, dataset %s", (_n, set) => {
  it("shows the configured sources, even when the data carries update stamps", () => {
    const stamped = [...set.data.posts, ...set.data.backlinks, ...set.data.metrics].some(
      (x) => x.updated,
    );
    const f = footer(set, "Campaign");
    expect(f).toContain(set.config.footer.sources);
    if (stamped) expect(f).toContain("Data last updated");
    expect(f).not.toContain("PR sweeps");
  });

  it("shows every disclaimer on both views", () => {
    for (const view of ["Campaign", "Intelligence"] as const) {
      const f = footer(set, view);
      for (const d of set.config.footer.disclaimers)
        expect(f, `${view}: ${d.slice(0, 40)}`).toContain(d);
      cleanup();
    }
  });
});
