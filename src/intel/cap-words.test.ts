import { describe, it, expect } from "vitest";
import { BRIEFING_MAX_WORDS, capWords } from "./engine.server";
describe("capWords", () => {
  it("caps new briefings at 750 words", () => {
    expect(BRIEFING_MAX_WORDS).toBe(750);
    const t = Array.from({ length: 100 }, () => "One two three four five six seven eight.").join(" ");
    const out = capWords(t, BRIEFING_MAX_WORDS);
    expect(out.split(/\s+/).length).toBe(744);
    expect(out.endsWith(".")).toBe(true);
  });
  it("preserves a factual article of exactly 750 words", () => {
    const text = Array.from({ length: 750 }, () => "Fact.").join(" ");
    expect(capWords(text, BRIEFING_MAX_WORDS)).toBe(text);
  });
  it("leaves short articles unchanged without padding", () => { expect(capWords("Short story.", BRIEFING_MAX_WORDS)).toBe("Short story."); });
});
