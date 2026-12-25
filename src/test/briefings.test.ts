import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMPANIES, buildBriefing, findCompany, namesCompany, sentences, type RegistryData } from "@/briefings/build";
import { briefingPdf, printable } from "@/briefings/pdf";

const registry = JSON.parse(readFileSync("public/canton/data/registry.json", "utf8")) as RegistryData;
const github = { accounts: 1, repos: 1234, stars: 5678, lastPush: "2026-12-24T00:00:00Z", observedAt: null, url: "https://github.com/x" };
const long = Array.from({ length: 5 }, (_, i) => ({ title: `Story ${i}: ${"a long headline about settlement ".repeat(4)}`, url: `https://example.com/${i}`, date: `2026-12-2${i}`, source: "example.com" }));

describe("company briefings", () => {
  it("has 100 distinct companies with clean addresses, all in the registry", () => {
    expect(new Set(COMPANIES.map((c) => c.id)).size).toBe(100);
    expect(new Set(COMPANIES.map((c) => c.slug)).size).toBe(100);
    for (const c of COMPANIES) { expect(c.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/); expect(buildBriefing(c, registry)?.name).toBeTruthy(); }
  });
  it("finds a company by address or registry id", () => { expect(findCompany("JP-Morgan")?.id).toBe("j-p-morgan"); expect(findCompany("j-p-morgan")?.slug).toBe("jp-morgan"); expect(findCompany("nope")).toBeUndefined(); });
  it("never prints the registry's keyword-matched adoption stage", () => { const b = buildBriefing(findCompany("dtcc")!, registry)!; expect(b).not.toHaveProperty("adoption"); expect(JSON.stringify(b)).not.toMatch(/measurable|Global Trade Repository service, through/); });
  it("keeps headlines about the company and drops ones that only share a word", () => {
    const is = (id: string, name: string, t: string) => namesCompany(t, { id, name });
    expect(is("ledger", "Ledger", "Retail holders gain self-custody access to Canton Coin through Ledger Wallet")).toBe(true);
    expect(is("ledger", "Ledger", "July Canton volume on Broadridge's Distributed Ledger Repo platform")).toBe(false);
    expect(is("send", "send", "Canton users can hold and send assets through 5N Loop")).toBe(false);
    expect(is("copper", "Copper", "Tharimmune names Copper as Canton Coin custodian")).toBe(true);
    expect(is("copper", "Copper", "A pilot that settles copper trades on Canton")).toBe(false);
    expect(is("j-p-morgan", "J.P. Morgan", "JPMorgan brings JPM Coin to Canton")).toBe(true);
    expect(is("crypto-com", "Crypto.com", "Nebraska sues Crypto.com over sports contracts")).toBe(false);
  });
  it("cuts text at a sentence", () => { expect(sentences("One is here. Two is here. Three is cut off", 30)).toBe("One is here. Two is here."); });
  it("keeps letters the built-in font can print", () => { expect(printable("Société “x”\u2011Łukasz ş")).toBe("Société “x”-Lukasz s"); });
  it("fits every company on one tagged page, even with long headlines", () => {
    for (const c of COMPANIES) for (const extra of [{}, { stories: long, github }]) {
      const b = buildBriefing(c, registry, extra)!, r = briefingPdf(b), raw = r.pdf.output();
      expect(r.bottom, c.slug).toBeLessThanOrEqual(r.limit); expect(r.pdf.getNumberOfPages()).toBe(1);
      for (const k of ["/StructTreeRoot", "/Marked true", "/Lang (en-US)", "/S /H1", "/DisplayDocTitle true"]) expect(raw, `${c.slug} ${k}`).toContain(k);
    }
  }, 60_000);
});
