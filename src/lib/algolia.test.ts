import { describe, expect, it } from "vitest";
import { highlightParts } from "./algolia";

// Algolia escapes source text and wraps matches in <em>; results must come back as plain text only.
describe("search highlight", () => {
  it("shows escaped HTML from a GitHub description as literal text", () => {
    const parts = highlightParts('Daml &lt;img src=x onerror=&quot;alert(1)&quot;&gt; <em>canton</em> tools');
    expect(parts).toEqual(['Daml <img src=x onerror="alert(1)"> ', "canton", " tools"]);
  });
  it("drops any raw tag other than the match markers", () => {
    expect(highlightParts('<script>alert(1)</script><em>Canton</em>')).toEqual(["alert(1)", "Canton", ""]);
  });
});
