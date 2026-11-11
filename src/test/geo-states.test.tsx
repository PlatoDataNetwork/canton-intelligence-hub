import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";

import { DATASETS } from "./datasets";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// An engine that gives no AI answer is not an engine that answers without naming the company. Martı had to
// drop two of sixteen prompts for want of that third state, and MVIS and Martı both put "one engine
// reached" / "rate-limited" notes in the wrong place for want of engines[].note.
describe("AI visibility: no-answer prompts and engine notes", () => {
  const set = DATASETS.example;
  const run = [...set.data.geo].sort((a, b) => a.date.localeCompare(b.date)).at(-1)!;
  /** Open the AI Search view and a named section of its rail, and return the body. */
  const open = (rail: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    const tab = [...r.container.querySelectorAll('[role="tab"]')].find(
      (t) => (t.textContent || "").trim() === "Web Audit",
    );
    if (tab)
      act(() => {
        fireEvent.click(tab);
      });
    const link = [...r.container.querySelectorAll(".airail-link")].find((b) =>
      (b.textContent || "").trim().startsWith(rail),
    );
    if (link)
      act(() => {
        fireEvent.click(link);
      });
    return r.container.querySelector(".aibody")!;
  };
  const vis = () => open("AI visibility");

  it("the example carries one no-answer prompt and one engine note", () => {
    expect(run.prompts.flatMap((p) => p.hit).filter((h) => h == null)).toHaveLength(1);
    expect(run.engines.filter((e) => e.note)).toHaveLength(1);
  });

  it("draws a no-answer as a hollow dot, titled as such", () => {
    const none = [...open("Prompts").querySelectorAll(".typedot.none")];
    expect(none).toHaveLength(1);
    expect(none[0]!.getAttribute("title")).toBe("Google AI Overview: no AI answer");
  });

  it("leaves no-answers out of the coverage counts", () => {
    const unb = run.prompts.filter((p) => !(p.branded ?? p.type === "branded"));
    const answered = unb.flatMap((p) => p.hit).filter((h) => h != null);
    const hits = answered.filter(Boolean).length;
    const row = vis().querySelector("[data-unbranded-answers]")!;
    expect(row.getAttribute("title")).toBe(`${hits} of ${answered.length} answers`);
    expect(answered.length).toBe(unb.length * run.engines.length - 1);
  });

  it("shows each engine note on the page", () => {
    const notes = vis().querySelector("[data-engine-notes]")!;
    expect(notes.textContent).toContain(`${run.engines[4]!.name}: ${run.engines[4]!.note}`);
  });
});
