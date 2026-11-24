import { describe, expect, it } from "vitest";
import { MAX_SUMMARY_WORDS, MIN_SUMMARY_WORDS, capWords, countWords, splitSummary, stripSourceStamp } from "./summary-cap";

describe("signal summary word cap", () => {
  it("caps a summary at 22 words", () => {
    expect(MAX_SUMMARY_WORDS).toBe(22);
    const long =
      "BitSafe started with a single conviction: institutional digital asset infrastructure had to be built, not theorized about, and the team has spent the last several years proving that point to investors, regulators and customers across three continents and two separate product lines.";
    expect(countWords(capWords(long, MAX_SUMMARY_WORDS))).toBeLessThanOrEqual(MAX_SUMMARY_WORDS);
  });

  it("keeps the reference summary untouched", () => {
    const title = "BitSafe — Canton Network Project | CantonNews";
    const body = "BitSafe started with a single conviction: institutional digital asset infrastructure had to be built, not theorized about.";
    expect(countWords(title)).toBe(5);
    const s = splitSummary(title, body);
    expect(s.title).toBe(title);
    expect(s.body).toBe(body);
    expect(countWords(`${s.title} ${s.body}`)).toBe(22);
  });

  it("splits the budget so headline plus summary stay inside the cap", () => {
    const s = splitSummary("Alpha launches tokenized settlement on Canton", "One. Two. Three. Four. Five. Six. Seven. Eight. Nine. Ten. Eleven. Twelve. Thirteen. Fourteen. Fifteen. Sixteen. Seventeen.");
    expect(countWords(`${s.title} ${s.body}`)).toBeLessThanOrEqual(MAX_SUMMARY_WORDS);
    expect(s.body).toContain("…");
  });

  it("shows no summary when the headline leaves no room for a sentence", () => {
    const title = "Canton Coin's open-interest-weighted futures funding deepens to negative 0.0056% as open interest reads $32.43 million";
    expect(countWords(title)).toBe(15);
    const s = splitSummary(title, "Canton Signal Feed (Nov 21, 2026 · 7:42 AM ET) - Some other sentence here.");
    expect(s.body).toBe("");
    expect(countWords(s.title)).toBeLessThanOrEqual(MAX_SUMMARY_WORDS);
  });

  it("drops the source stamp so it does not eat the word budget", () => {
    const body = "Canton Signal Feed (Nov 21, 2026 · 7:42 AM ET) - Canton ranks 64th among 289 chains by locked value.";
    expect(stripSourceStamp(body)).toBe("Canton ranks 64th among 289 chains by locked value.");
    const s = splitSummary("Canton ranks 64th among 289 chains", body);
    expect(s.body.startsWith("Canton Signal Feed")).toBe(false);
  });

  it("leaves ordinary parentheses alone", () => {
    const body = "The fund (launched in 2024) added two more validators this week.";
    expect(stripSourceStamp(body)).toBe(body);
  });

  it("drops the summary when the headline alone fills the cap", () => {
    const title = Array.from({ length: MAX_SUMMARY_WORDS }, (_, k) => `w${k + 1}`).join(" ");
    const s = splitSummary(title, "Never shown.");
    expect(s.body).toBe("");
    expect(countWords(s.title)).toBe(MAX_SUMMARY_WORDS);
  });

  it("never cuts a word in half or leaves a dangling comma", () => {
    expect(capWords("Alpha, beta, gamma, delta, epsilon, zeta", 3)).toBe("Alpha, beta, gamma…");
  });

  it("keeps headline marks that are not words", () => {
    expect(capWords("BitSafe — Canton Network Project | CantonNews extra words", 5)).toBe("BitSafe — Canton Network Project | CantonNews…");
  });

  it("handles missing summaries", () => {
    expect(splitSummary("Only a headline", null).body).toBe("");
    expect(capWords("   ", 5)).toBe("");
    expect(MIN_SUMMARY_WORDS).toBe(8);
  });
});
