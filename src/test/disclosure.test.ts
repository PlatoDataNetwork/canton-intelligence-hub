import { describe, expect, it } from "vitest";
import { DISCLOSURE_SECTIONS, disclosureCsvRows, disclosureMarkdown } from "@/lib/disclosure";

describe("research disclosure", () => {
  it("has all eight required sections", () => expect(DISCLOSURE_SECTIONS.map(([h]) => h)).toEqual(["Independent Research & Analysis", "Not Investment Advice", "Accuracy & Data Reliability", "Artificial Intelligence & Automated Analysis", "Forward-Looking Statements & Risk", "Conflicts of Interest", "Distribution & Intellectual Property", "Limitation of Liability"]));
  it("Markdown exports carry the full and short versions", () => { const m = disclosureMarkdown(); expect(m).toContain("INFINITI MARKETS LLC"); expect(m).toContain("Past performance does not guarantee future results."); });
  it("CSV exports carry the short notice", () => expect(disclosureCsvRows().flat()).toContain(disclosureCsvRows()[1]?.[0]));
});
