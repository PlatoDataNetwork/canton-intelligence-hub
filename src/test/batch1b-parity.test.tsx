/* Batch 1B regression: the legacy Explorer/CIP views and the new React pages render the same figures
   from the same recorded read-only responses (captured once from the public endpoints; not app data). */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { render, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { ExplorerPage } from "@/components/redesign/Explorer";
import { CipIndexPage } from "@/components/redesign/CipIndex";
import { cipSummary } from "@/components/redesign/cip-model";
import { flowModel, mergeRows, norm, statsModel, validatorModel, governanceModel } from "@/components/redesign/explorer-model";

const fx = (f: string) => JSON.parse(readFileSync(`src/test/fixtures/${f}.json`, "utf8"));
const EX: Record<string, any> = { stats: fx("explorer-stats"), "stats/tx-history": fx("explorer-history"), transfers: fx("explorer-transfers"), transactions: fx("explorer-transactions"), validators: fx("explorer-validators"), governance: fx("explorer-governance"), rounds: fx("explorer-rounds") };
const CIP = fx("cip-index"), HIST = JSON.parse(readFileSync("public/canton/data/canton-index-history.json", "utf8"));
const res = (body: unknown) => ({ ok: true, status: 200, headers: new Headers(), json: async () => body });
const fetchMock = vi.fn(async (url: string) => {
  if (url.includes("/api/public/explorer")) return res(EX[new URL(url, "http://x").searchParams.get("p")!] ?? {});
  if (url.includes("/api/public/canton-index")) return res(CIP);
  if (url.includes("canton-index-history")) return res(HIST);
  throw new Error("unexpected request " + url);
});
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
function legacy(files: string[]) {
  const w: Record<string, any> = {};
  const ctx = { window: w, document, location: { hostname: "localhost" }, fetch: fetchMock, setTimeout, clearTimeout, matchMedia: window.matchMedia, Date, Event, ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } };
  for (const f of files) runInNewContext(readFileSync("public/canton/" + f, "utf8"), ctx);
  const view = document.createElement("main"); document.body.appendChild(view); return { w, view };
}
const txt = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

beforeAll(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  // The React page loads the same unchanged engines the legacy view uses.
  for (const f of ["cip-chart.js", "cip-nav.js"]) runInNewContext(readFileSync("public/canton/" + f, "utf8"), { window });
});
afterEach(() => { cleanup(); document.body.innerHTML = ""; });

describe("Explorer parity", () => {
  it("shows the same network figures, live-flow analytics, validators and governance as the legacy view", async () => {
    const { w, view } = legacy(["explorer.js"]);
    w["CantonExplorer"].render({ view, esc });
    await waitFor(() => expect(view.querySelector("#cxFlow .cx-mini")).not.toBeNull(), { timeout: 4000 });
    await waitFor(() => expect(view.querySelector("#cxGov .cx-vote")).not.toBeNull(), { timeout: 5000 });
    const old: Record<string, string> = {}; view.querySelectorAll(".cx-stat").forEach((s) => { old[txt(s.querySelector("small"))] = txt(s.querySelector("b")); });
    const oldFlow: Record<string, string> = {}; view.querySelectorAll("#cxFlow .cx-mini div").forEach((d) => { oldFlow[txt(d.querySelector("small"))] = txt(d.querySelector("b")); });
    const oldVal = [...view.querySelectorAll("#cxVal .cx-hb")].map((r) => [txt(r.querySelector("span")), txt(r.querySelector("b"))]);
    const oldGov = txt(view.querySelector("#cxGov .src"));
    w["CantonExplorer"].destroy();

    const ui = render(<ExplorerPage />);
    await waitFor(() => expect(ui.container.querySelector(".rd-cx-mini")).not.toBeNull(), { timeout: 4000 });
    await waitFor(() => expect(ui.container.querySelector(".rd-cx-votes")).not.toBeNull(), { timeout: 5000 });
    const neu: Record<string, string> = {}; ui.container.querySelectorAll(".rd-kpi").forEach((k) => { neu[txt(k.querySelector(".rd-kpi-l"))] = txt(k.querySelector(".rd-kpi-v")); });
    const map: Record<string, string> = { "Market cap": "Market capitalisation" };
    for (const k of ["Market cap", "Transactions", "Validators", "Super Validators", "Parties", "CC price", "CC supply", "Rewards paid", "Featured apps", "Avg tx / day (14d)", "14-day trend", "Tx per party", "Network version"]) expect(neu[map[k] ?? k], k).toBe(old[k]);
    expect(neu["Busiest day (6M)"]).toBe(old["Busiest day (6M)"]!.replace(/\d{4}-\d{2}-\d{2}$/, "").trim());
    const neuFlow: Record<string, string> = {}; ui.container.querySelectorAll(".rd-cx-mini div").forEach((d) => { neuFlow[txt(d.querySelector("small"))] = txt(d.querySelector("b")); });
    expect(neuFlow).toEqual(oldFlow);
    const v = validatorModel(EX["validators"]);
    expect([...v.sponsors, ...v.months].map(([k, x]) => [k, String(x)])).toEqual(oldVal);
    expect(txt(ui.container.querySelector(".rd-cx-votes")?.closest(".rd-panel")?.querySelector(".rd-panel-h p"))).toBe(oldGov);
    ui.unmount();
  }, 20000);

  it("keeps the legacy feed merge: newest first, de-duplicated, capped at 200, fresh only after first load", () => {
    const list = (EX["transfers"] as any).transfers.map((x: any) => norm("transfers", x)), seen = new Set<string>();
    const a = mergeRows([], seen, list); expect(a).toHaveLength(25); expect(a.every((r) => !r.fresh)).toBe(true); expect(a[0]!.id).toBe(list[0].id);
    expect(mergeRows(a, seen, list)).toHaveLength(25);
    expect(flowModel(a, 0)!.value).toBe("—");
    expect(statsModel(EX["stats"]).marketCap.startsWith("$")).toBe(true);
    expect(governanceModel({ vote_requests: [{ vote_before: "2999-01-01" }, { vote_before: "2000-01-01" }] }).open).toBe(1);
  });
});

describe("Canton Index parity", () => {
  it("renders identical summary, NAV model, analytics, contributions and holdings, including after input changes", async () => {
    const { w, view } = legacy(["analytics.js", "cip-nav.js", "cip-chart.js", "canton-index.js"]);
    w["CantonIndex"].render({ view, esc });
    await waitFor(() => expect(txt(view.querySelector("#ixNav"))).not.toBe("—"));
    const snap = (root: ParentNode, sel: { nav: string; gross: string; net: string; rows: string }) => ({ nav: txt(root.querySelector(sel.nav)), gross: txt(root.querySelector(sel.gross)), net: txt(root.querySelector(sel.net)), rows: [...root.querySelectorAll(sel.rows)].map((r) => [...r.querySelectorAll("td")].map((td) => txt(td))) });
    const L = { nav: "#ixNav", gross: "#ixGross", net: "#ixNet", rows: "#ixNavHoldings tr" }, N = { nav: "#ixNav", gross: "#ixGross", net: "#ixNet", rows: ".rd-ix-model + .rd-table-wrap tbody tr" };
    const oldStats = [...view.querySelectorAll(".ix-stat b")].map(txt);
    const oldAn = [...view.querySelectorAll(".ix-chart .ix-analytics b")].map(txt);
    const oldFlows = [...view.querySelectorAll(".ix-flow-row")].map((r) => [txt(r.firstElementChild), txt(r.lastElementChild)]).sort();
    const oldPrints = [...([...view.querySelectorAll(".ix-log table")].find((t) => txt(t.querySelector("th")) === "Date · UTC")!.querySelectorAll("tbody tr"))].map((r) => [...r.querySelectorAll("td")].map(txt));
    const old1 = snap(view, L);
    const set = (root: ParentNode, id: string, v: string) => { const el = root.querySelector<HTMLInputElement>(id)!; el.value = v; fireEvent.input(el); };
    set(view, "#ixReserve", "2000000"); set(view, "#ixLiabilities", "100000"); const old2 = snap(view, L);
    const ui = render(<CipIndexPage />), c = ui.container;
    await waitFor(() => expect(txt(c.querySelector("#ixNav"))).not.toBe("—"), { timeout: 4000 });
    const kv = (l: string) => txt([...c.querySelectorAll(".rd-kpi")].find((k) => txt(k.querySelector(".rd-kpi-l")) === l)?.querySelector(".rd-kpi-v"));
    expect(txt(c.querySelector(".rd-ix-level"))).toBe(oldStats[0]);
    expect(kv("Canton Coin target")).toBe("50.00%"); expect(oldStats[1]).toBe("50.00%");
    expect(kv("Ecosystem basket")).toBe(oldStats[2]);
    expect(kv("Since inception")).toBe(oldStats[3]);
    expect(oldStats[4]!.startsWith(kv("CIP token · modeled NAV"))).toBe(true);
    expect([...c.querySelectorAll(".rd-ix-stats b")].map(txt)).toEqual(oldAn);
    expect([...c.querySelectorAll(".rd-ix-flow li")].map((r) => [txt(r.firstElementChild), txt(r.lastElementChild)]).sort()).toEqual(oldFlows);
    expect([...c.querySelectorAll(".rd-table-tall tbody tr")].map((r) => [...r.querySelectorAll("td")].map(txt))).toEqual(oldPrints);
    expect(snap(c, N)).toEqual(old1);
    expect(c.querySelector<HTMLInputElement>("#ixSupply")!.value).toBe("100000000");
    set(c, "#ixReserve", "2000000"); set(c, "#ixLiabilities", "100000");
    await waitFor(() => expect(snap(c, N)).toEqual(old2));
  }, 20000);

  it("keeps the 50% Canton Coin baseline and equal ecosystem split from the protocol response", () => {
    const s = cipSummary(CIP), cc = s.included.find((x: any) => x.id === "canton-network");
    expect(cc.target).toBe(0.5);
    const others = s.included.filter((x: any) => x.id !== "canton-network");
    expect(others.reduce((a: number, x: any) => a + x.target, 0)).toBeCloseTo(0.5, 12);
    expect(new Set(others.map((x: any) => x.target.toFixed(12))).size).toBe(1);
    expect(s.ecosystem).toBe(`${others.length} assets · 50%`);
    expect(cipSummary({ ...CIP, constituents: [] }).ecosystem).toBe("Awaiting quotes");
  });
});
