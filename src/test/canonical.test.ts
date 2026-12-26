import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { defaultCanonical, suppliesCanonical, isNotFoundPage, isNotFoundOrErrorPage } from "@/lib/canonical";

describe("not-found and error canonical guard", () => {
  it.each([
    { status: "notFound" },
    { status: "success", _notFound: true },
    { status: "success", globalNotFound: true },
  ])("recognizes a not-found boundary: %j", (match) => {
    expect(isNotFoundPage([{ status: "success" }, match])).toBe(true);
    expect(isNotFoundOrErrorPage([{ status: "success" }, match])).toBe(true);
  });
  it("suppresses the default canonical on an error without calling it not-found", () => {
    expect(isNotFoundOrErrorPage([{ status: "success" }, { status: "error" }])).toBe(true);
    expect(isNotFoundPage([{ status: "error" }])).toBe(false);
  });
  it.each([
    { matches: [] },
    { matches: [{}] },
    { matches: [{ status: "success" }] },
    { matches: [{ status: "pending" }] },
    { matches: [{ status: "success", _notFound: false, globalNotFound: false }] },
  ])("keeps the default canonical for ordinary matches: %j", ({ matches }) => {
    expect(isNotFoundOrErrorPage(matches)).toBe(false);
    expect(isNotFoundPage(matches)).toBe(false);
  });
});

describe("one canonical per page", () => {
  it("finds a canonical supplied by any matched route", () => {
    const root = { links: [{ rel: "stylesheet" }, { rel: "icon" }] };
    expect(suppliesCanonical([root, { links: [{ rel: "canonical" }] }])).toBe(true);
    expect(suppliesCanonical([root, {}, { links: [undefined, { rel: " Canonical " }] }])).toBe(true);
  });
  it("reports none when no matched route supplies one", () => {
    expect(suppliesCanonical([])).toBe(false);
    expect(suppliesCanonical([{ links: [{ rel: "stylesheet" }, { rel: "alternate" }] }, {}, { links: undefined }])).toBe(false);
  });
  it("builds the default address without a trailing slash", () => {
    expect(defaultCanonical("https://canton.w3ai.io", "/")).toBe("https://canton.w3ai.io/");
    expect(defaultCanonical("https://canton.w3ai.io", "/registry/")).toBe("https://canton.w3ai.io/registry");
    expect(defaultCanonical("https://canton.w3ai.io", "/signals/a-story")).toBe("https://canton.w3ai.io/signals/a-story");
  });
  it("the root shell decides from the matched routes, not from a list of paths", () => {
    const root = readFileSync("src/routes/__root.tsx", "utf8");
    expect(root).toContain("suppliesCanonical(state.matches)");
    expect(root).not.toContain("OWN_CANONICAL");
    expect(root.match(/rel="canonical"/g)).toHaveLength(1);
  });
});
