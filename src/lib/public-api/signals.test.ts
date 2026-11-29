import { describe, expect, it } from "vitest";
import { parseSignalQuery, signalsCsv } from "./handlers";
const q = (s: string) => parseSignalQuery(new URL("https://x.test/v2/signals?" + s));
describe("v2 signal filters", () => {
  it("defaults to article signals (news + briefings), no GitHub", () => {
    expect(q("").value?.source_types).toEqual(["web", "muse"]);
  });
  it("maps friendly types", () => {
    expect(q("type=briefing").value?.source_types).toEqual(["muse"]);
    expect(q("type=github").value?.source_types).toEqual(["github"]);
    expect(q("type=news").value?.source_types).toEqual(["web"]);
    expect(q("type=all").value?.source_types).toEqual(["web", "muse", "github"]);
  });
  it("caps limit at 200 and rejects unknown types", () => {
    expect(q("limit=500").error).toBeTruthy();
    expect(q("type=tweets").error).toBeTruthy();
    expect(q("source_type=foo").error).toBeTruthy();
  });
  it("neutralises spreadsheet formulas in CSV", () => {
    expect(signalsCsv([{ title: "=HYPERLINK(1)" }])).toContain("'=HYPERLINK(1)");
  });
});
