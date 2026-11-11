import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { Dashboard } from "@/dash/Dashboard";
import { DATASETS } from "./datasets";

beforeEach(() => { localStorage.clear(); location.hash = ""; Element.prototype.scrollIntoView ??= () => {}; window.scrollTo = () => {}; });
afterEach(cleanup);

it("exposes the optional review view and switches back to Campaign", () => {
  const set = DATASETS.active;
  render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("tab", { name: "Rebranding" }));
  expect(location.hash).toBe("#rebranding");
  expect(screen.getByRole("tab", { name: "Rebranding" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.click(screen.getByRole("tab", { name: /^Campaign$/ }));
  expect(location.hash).toBe("#overview");
});

it("does not expose the view when company content omits it", () => {
  const set = DATASETS.active;
  const { rebranding: omitted, ...content } = set.content;
  localStorage.setItem(`${set.config.key}-view`, "rebranding");
  render(<Dashboard config={set.config} content={content} snapshot={set.data} />);
  expect(screen.queryByRole("tab", { name: "Rebranding" })).toBeNull();
  expect(screen.getByRole("tab", { name: /^Campaign$/ }).getAttribute("aria-selected")).toBe("true");
});

it("keeps the supplied production and launch dates as proposed review data", () => {
  const rows = DATASETS.active.content.rebranding?.sections.find((s) => s.id === "launch")?.rows;
  expect(rows?.find((r) => r[0] === "October 28–30, 2026")?.[1]).toContain("Friday October 30");
  expect(rows?.find((r) => r[0] === "Week of November 9, 2026")?.[2]).toBe("Campaign launch · proposed and approval-dependent.");
});
/**
 * A swatch is the one place on the dashboard where a label and a colour claim to be the same thing,
 * so the chip must be painted the hex its caption states. Martı's TikTok card was a real, dated,
 * plausible number under the wrong label; a chip painted navy under "#547EFF" would be the same
 * failure in colour. This reads the active content, so it holds for whatever palette a company ships.
 */
const rgb = (hex: string) => {
  const v = parseInt(hex.replace("#", ""), 16);
  return `rgb(${v >> 16}, ${(v >> 8) & 255}, ${v & 255})`;
};

it("paints every colour chip the hex its caption states", () => {
  const set = DATASETS.active;
  const palette = set.content.rebranding?.kit?.palette;
  if (!palette?.length) return; // a company with no kit has nothing to check
  render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("tab", { name: "Rebranding" }));
  const chips = document.querySelectorAll<HTMLElement>(".swatch");
  expect(chips.length).toBe(palette.length);
  chips.forEach((sw, i) => {
    const want = palette[i]!;
    expect([want.name, sw.querySelector("code")?.textContent]).toEqual([want.name, want.hex]);
    // jsdom may keep the inline value as written or normalise it to rgb(); both are the same colour.
    const painted = (sw.querySelector(".chip") as HTMLElement).style.background.toLowerCase();
    expect([want.hex, [want.hex.toLowerCase(), rgb(want.hex)].includes(painted), painted]).toEqual([
      want.hex,
      true,
      painted,
    ]);
  });
});

it("shows one sample card per delivered card, each with a real image path", () => {
  const set = DATASETS.active;
  const cards = set.content.rebranding?.kit?.cards;
  if (!cards?.length) return;
  render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("tab", { name: "Rebranding" }));
  const shots = [...document.querySelectorAll<HTMLImageElement>("#b-cards img.packshot")];
  expect(shots.length).toBe(cards.length);
  shots.forEach((img, i) => {
    expect(img.getAttribute("src")).toContain(cards[i]!.image);
    expect(img.getAttribute("alt")).toBe(cards[i]!.alt);
  });
});

it("drops the kit, its nav entries and nothing else when a brief has no kit", () => {
  const set = DATASETS.active;
  const { kit: dropped, ...rebranding } = set.content.rebranding!;
  const content = { ...set.content, rebranding };
  render(<Dashboard config={set.config} content={content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("tab", { name: "Rebranding" }));
  expect(document.querySelector("#b-kit")).toBeNull();
  expect(document.querySelector("#b-cards")).toBeNull();
  // The sections and the preview the brief already had are untouched.
  for (const s of rebranding.sections) expect(document.querySelector(`#b-${s.id}`)).not.toBeNull();
  expect(document.querySelector("#b-preview")).not.toBeNull();
});

it("labels a section's columns with its own headers where it sets them", () => {
  const set = DATASETS.active;
  const withHeaders = set.content.rebranding?.sections.filter((s) => s.headers);
  if (!withHeaders?.length) return;
  render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("tab", { name: "Rebranding" }));
  for (const s of withHeaders) {
    const ths = [...document.querySelectorAll(`#b-${s.id} thead th`)].map((t) => t.textContent);
    expect([s.id, ths]).toEqual([s.id, s.headers]);
  }
  // A section without headers keeps the shared default, so the two cannot drift apart silently.
  const plain = set.content.rebranding!.sections.find((s) => !s.headers);
  if (plain)
    expect([...document.querySelectorAll(`#b-${plain.id} thead th`)].map((t) => t.textContent)).toEqual(
      ["Item", "Direction / deliverable", "Review / source"],
    );
});
