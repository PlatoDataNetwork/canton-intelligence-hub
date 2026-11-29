import { describe, expect, it } from "vitest";
import { filterOptions } from "./combobox-options";

const CATS = ["", "AI & Agents", "Data & Analytics", "Forensics & Security", "Security", "RWA"];

describe("filterOptions", () => {
  it("keeps every option when nothing is typed", () => {
    expect(filterOptions(CATS, "   ")).toHaveLength(CATS.length);
  });

  it("keeps only categories whose name contains the typed text", () => {
    expect(filterOptions(CATS, "sec").map((o) => o.label)).toEqual(["Forensics & Security", "Security"]);
  });

  it("matches regardless of letter case and stray spaces", () => {
    expect(filterOptions(CATS, "  ANALYTICS ").map((o) => o.label)).toEqual(["Data & Analytics"]);
  });

  it("also matches an option whose value contains the text, not just its label", () => {
    const opts = [{ value: "rwa-tokens", label: "Real World Assets" }];
    expect(filterOptions(opts, "rwa-t").map((o) => o.label)).toEqual(["Real World Assets"]);
  });

  it("returns nothing when no category matches", () => {
    expect(filterOptions(CATS, "zzz")).toEqual([]);
  });
});
