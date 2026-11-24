import { describe, it, expect } from "vitest";
import { capWords } from "./engine.server";
describe("capWords", () => {
  it("keeps articles at or under 500 words", () => {
    const t = Array.from({ length: 80 }, () => "One two three four five six seven eight.").join(" ");
    const out = capWords(t, 500);
    expect(out.split(/\s+/).length).toBeLessThanOrEqual(500);
    expect(out.endsWith(".")).toBe(true);
  });
  it("leaves short articles unchanged", () => { expect(capWords("Short story.", 500)).toBe("Short story."); });
});
