import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => { document.body.innerHTML = ""; });

it("loads the same company asset catalog from nested dashboard addresses", async () => {
  const view = document.createElement("main");
  document.body.append(view);
  const windowMock: { CompanyDashboard?: { render: (context: unknown) => void } } = {};
  const fetch = vi.fn(async (url: string) => ({
    ok: true,
    json: async () => url.includes("whitepapers") ? { projects: {} } : [{ id: "bitcoin", name: "Bitcoin", symbol: "btc" }],
  }));
  runInNewContext(readFileSync("public/canton/company.js", "utf8"), {
    window: windowMock, document, fetch, AbortController, setTimeout, clearTimeout, URL,
    CIH: { abs: (url: string) => `/canton/${url}`, hash: "#/project/manual-company" },
  });
  windowMock.CompanyDashboard?.render({
    view, id: "manual-company", state: { companyTab: "market" }, g: { repos: [] },
    p: { id: "manual-company", name: "Fund", verification: "test", links: [], roles: [], utilities: [], categories: [], descriptions: [] },
    h: { esc: String, logo: () => "", pill: String, dot: () => "", num: String, VERIF: { test: ["Verified", "good"] } },
  });
  const query = view.querySelector<HTMLInputElement>("#assetQuery");
  const form = view.querySelector<HTMLFormElement>("#assetSearch");
  if (!query || !form) throw new Error("Company market search was not rendered");
  query.value = "bitcoin";
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  await vi.waitFor(() => expect(view.querySelector('[data-asset="bitcoin"]')).not.toBeNull());
  expect(fetch).toHaveBeenCalledWith("/canton/data/assets.json", expect.any(Object));
});