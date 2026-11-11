import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";

import { DATASETS, type Set } from "./datasets";
import { tab } from "./tabs";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function register(set: Set) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  act(() => {
    fireEvent.click(tab(r.container, "Intelligence"));
  });
  return r.container.querySelector("[data-module='risks']")!;
}

// A graded risk level must never read as a sourced figure: the flag travels with the data (risks[].basis)
// and the register shows it, with a caveat whenever any row is editorial.
describe("risk provenance", () => {
  it("tags editorial rows, shows each source, and adds the caveat", () => {
    const reg = register(DATASETS.example);
    const rows = [...reg.querySelectorAll("tbody tr")];
    const editorial = DATASETS.example.data.risks.filter((r) => r.basis === "editorial").length;
    expect(editorial).toBeGreaterThan(0);
    const tagged = rows.filter((tr) =>
      [...tr.querySelectorAll("td:nth-child(2) .tag")].some((t) => t.textContent === "editorial"),
    );
    expect(tagged).toHaveLength(editorial);
    expect(reg.textContent).toContain("Source: 10-Q risk factors (example)");
    expect(reg.querySelector("[data-caveat='editorial-risks']")).not.toBeNull();
  });

  it("shows no tag and no caveat when no row is editorial (COPR)", () => {
    const reg = register(DATASETS.copr);
    expect(reg.querySelector("[data-caveat='editorial-risks']")).toBeNull();
    expect([...reg.querySelectorAll(".tag")].some((t) => t.textContent === "editorial")).toBe(
      false,
    );
  });
});
