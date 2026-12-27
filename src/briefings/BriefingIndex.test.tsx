import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BrowseSearch } from "./browse";
import type { BriefingRow } from "./build";

const state = vi.hoisted(() => ({ search: {} as BrowseSearch, navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  getRouteApi: () => ({ useSearch: () => state.search, useNavigate: () => state.navigate }),
  Link: ({ children, to: _to, params: _params, preload: _preload, ...props }: React.ComponentProps<"a"> & { to: string; params: unknown; preload: boolean }) => <a href="#" {...props}>{children}</a>,
}));
vi.mock("./BriefingRail", () => ({
  useMedia: () => false, ONE: "/briefing/$company", Logo: () => null,
  CompanyRail: ({ onGo, onClose }: { onGo: (s: string) => void; onClose: () => void }) => <aside><button onClick={() => onGo("beta")}>Next company</button><button onClick={() => onGo("alpha")}>Previous company</button><button onClick={onClose}>Close company panel</button></aside>,
}));
import { BriefingIndex } from "./BriefingIndex";

const rows: BriefingRow[] = ["alpha", "beta"].map((slug) => ({ slug, name: slug, category: "Custody", line: "", logo: null, website: null, roles: [], headline: { title: `${slug} news`, date: "2026-12-27", url: `https://example.com/${slug}`, source: "example.com" } }));
const scroll = vi.fn();
let offscreen = true;
beforeEach(() => {
  state.search = {}; state.navigate.mockReset(); scroll.mockReset(); offscreen = true;
  state.navigate.mockImplementation(({ search }: { search: (prev: BrowseSearch) => BrowseSearch }) => { state.search = search(state.search); });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ top: offscreen ? 2000 : 100, bottom: offscreen ? 2200 : 300, left: 0, right: 200, width: 200, height: 200, x: 0, y: 0, toJSON: () => ({}) }));
  vi.stubGlobal("scrollIntoView", scroll);
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: scroll });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it.each(["news", "grid"])("does not scroll on a %s card click, Close or Back, and returns focus to that exact card", (kind) => {
  const view = render(<BriefingIndex rows={rows} />);
  const card = view.container.querySelector<HTMLAnchorElement>(`${kind === "news" ? ".bfx-leads" : ".bfx-grid"} [data-bf-card="alpha"]`)!;
  const focus = vi.spyOn(card, "focus");
  fireEvent.click(card); view.rerender(<BriefingIndex rows={rows} />);
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Close company panel" })); view.rerender(<BriefingIndex rows={rows} />);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true }); expect(document.activeElement).toBe(card);
  fireEvent.click(card); view.rerender(<BriefingIndex rows={rows} />);
  state.search = {}; view.rerender(<BriefingIndex rows={rows} />);
  expect(focus).toHaveBeenLastCalledWith({ preventScroll: true }); expect(document.activeElement).toBe(card);
  expect(scroll).not.toHaveBeenCalled();
});

it("reveals offscreen direct-link and Previous/Next cards, but leaves visible cards alone", () => {
  state.search = { company: "alpha" };
  const view = render(<BriefingIndex rows={rows} />);
  expect(scroll).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Next company" })); view.rerender(<BriefingIndex rows={rows} />);
  expect(scroll).toHaveBeenCalledTimes(2);
  offscreen = false;
  fireEvent.click(screen.getByRole("button", { name: "Previous company" })); view.rerender(<BriefingIndex rows={rows} />);
  expect(scroll).toHaveBeenCalledTimes(2);
  cleanup(); render(<BriefingIndex rows={rows} />);
  expect(scroll).toHaveBeenCalledTimes(2);
});