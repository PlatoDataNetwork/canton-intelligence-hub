import { describe, expect, it } from "vitest";
import { completeSentences, xBriefingFit, xLength } from "./social-x";

const head = "Canton Briefings >> Dec 8, 2026 · 10:30 AM EST";
const tags = "#InfinitiMarkets #CantonNetwork #Tokenization";
const total = (title: string, f: { summary: string; tags: string }) =>
  xLength([head, title, f.summary, "https://canton.w3ai.io/signals/x", f.tags].filter(Boolean).join("\n\n"));

describe("X briefing fit", () => {
  it("keeps the whole first sentence when it fits", () => {
    const f = xBriefingFit(head, "Bank joins Canton", "The bank will settle bonds on Canton next year. More detail follows here.", tags)!;
    expect(f.summary).toBe("The bank will settle bonds on Canton next year.");
    expect(f.tags).toBe(tags);
  });
  it("drops hashtags before the summary, keeping #InfinitiMarkets", () => {
    const title = "T".repeat(110);
    const sum = "This is one complete sentence written to fit " + "w".repeat(10) + ".";
    const f = xBriefingFit(head, title, sum, tags)!;
    expect(f.summary).toBe(sum);
    expect(f.tags.startsWith("#InfinitiMarkets")).toBe(true);
    expect(f.tags.split(" ").length).toBeLessThan(3);
    expect(total(title, f)).toBeLessThanOrEqual(280);
  });
  it("uses a shorter complete sentence instead of cutting", () => {
    const long = "A".repeat(10) + " " + "word ".repeat(60).trim() + ".";
    const f = xBriefingFit(head, "Headline", `${long} The network added five new validators today.`, tags)!;
    expect(f.summary).toBe("The network added five new validators today.");
    expect(f.summary).not.toContain("…");
  });
});

it("does not start a sentence inside a decimal number", () => {
  expect(completeSentences("RLUSD grew to $1.15 billion in 2026 as custody uses expanded. A second sentence follows it here.")[0]).toBe("RLUSD grew to $1.15 billion in 2026 as custody uses expanded.");
});
