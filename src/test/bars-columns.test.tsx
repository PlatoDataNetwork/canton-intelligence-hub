/* The horizontal bars put three columns in one fixed viewBox: label, track, value. The bug this guards
   against shipped to production and no test saw it, because jsdom has no layout engine — every
   getBoundingClientRect() is 0, so a test that measures pixels here passes without checking anything.
   (scripts/bars-probe.mjs does the pixel measurement, in a real browser.)
   What jsdom CAN check is the geometry the component writes into the SVG, which is arithmetic rather
   than layout: the attributes are exact, and the value column is mono, the one face whose width is
   computable. Both defects are visible from the attributes alone. */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Bars } from "@/dash/ui";

afterEach(cleanup);

const svgOf = (rows: { k: string; v: number }[]) => {
  const r = render(<Bars rows={rows} emptyMsg="none" color="var(--sky)" />);
  return r.container.querySelector("svg")!;
};
const num = (el: Element | null, a: string) => Number(el?.getAttribute(a));

describe("the bar columns never overlap", () => {
  // Geist Mono's advance is 0.6em, so 12px type is 7.2 units per character. The component reserves
  // slightly more; anything less than the real advance would be the old bug back again.
  const MONO_MIN = 7.2;

  const cases: [string, { k: string; v: number }[]][] = [
    [
      "the reported rows",
      [
        { k: "Get Down On It", v: 604_200_000 },
        { k: "Summer Madness", v: 111_900_000 },
        { k: "Hollywood Swinging", v: 61_700_000 },
      ],
    ],
    [
      "a value wide enough to meet the bar",
      [
        { k: "One", v: 1_234_500_000 },
        { k: "Two", v: 1 },
      ],
    ],
    [
      "small values",
      [
        { k: "A", v: 3 },
        { k: "B", v: 1 },
      ],
    ],
    ["a single row at full width", [{ k: "Only", v: 42 }]],
  ];

  for (const [name, rows] of cases) {
    it(`leaves the value room to print: ${name}`, () => {
      const svg = svgOf(rows);
      const tracks = [...svg.querySelectorAll("g rect")].filter(
        (r) => r.getAttribute("fill") === "var(--track)",
      );
      const vals = [...svg.querySelectorAll("text.val")];
      expect(tracks.length).toBe(rows.length);
      const W = Number(svg.getAttribute("viewBox")!.split(" ")[2]);
      const trackRight = num(tracks[0]!, "x") + num(tracks[0]!, "width");
      // The value is right-anchored at W, so the room it has is W - trackRight. Every value must fit in
      // it at the mono advance, with the bar's right end clear of the first digit.
      const widest = Math.max(...vals.map((v) => (v.textContent ?? "").length));
      expect(W - trackRight).toBeGreaterThan(widest * MONO_MIN);
    });

    it(`keeps every bar inside the track: ${name}`, () => {
      const svg = svgOf(rows);
      // Only the row rects: the clipPath also holds one, and it has no fill attribute.
      const all = [...svg.querySelectorAll("g rect")];
      const tracks = all.filter((r) => r.getAttribute("fill") === "var(--track)");
      const fills = all.filter((r) => r.getAttribute("fill") !== "var(--track)");
      for (let i = 0; i < tracks.length; i++) {
        expect(num(fills[i]!, "width")).toBeLessThanOrEqual(num(tracks[i]!, "width") + 0.001);
        expect(num(fills[i]!, "x")).toBe(num(tracks[i]!, "x"));
      }
    });
  }

  it("clips the label to its own column, so a wrong width estimate cannot cross the track", () => {
    const rows = [{ k: "A title far longer than the column could ever hold", v: 10 }];
    const svg = svgOf(rows);
    const label = svg.querySelector("text:not(.val)")!;
    const clip = label.getAttribute("clipPath") ?? label.getAttribute("clip-path");
    expect(clip).toMatch(/^url\(#/);
    const rect = svg.querySelector("clipPath rect")!;
    const track = svg.querySelector('g rect[fill="var(--track)"]')!;
    // The clip must stop before the track starts, or it guarantees nothing.
    expect(num(rect, "x") + num(rect, "width")).toBeLessThanOrEqual(num(track, "x"));
    expect(label.textContent!.length).toBeLessThan(rows[0]!.k.length);
  });

  it("carries its own type and colour, so a call site without .chart still reads", () => {
    // Four of twenty-three call sites had no .chart ancestor. Inheriting type meant 15px text drawn in a
    // column sized for 12px, and fill:black on a dark panel.
    const svg = svgOf([{ k: "One", v: 1 }]);
    expect(svg.classList.contains("bars")).toBe(true);
  });
});
