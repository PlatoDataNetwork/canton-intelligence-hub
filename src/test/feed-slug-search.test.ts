import { describe, expect, it } from "vitest";
import { FOLDED_TITLE, feedSlug, slugPattern, slugSearchComplete } from "@/lib/feed-slug";

/* The story lookup trusts the word search and checks only "folded" titles after it, so every title must be found
   by one of the two; otherwise a story would open as "not found". */
const ilike = (title: string, pattern: string) => new RegExp("^" + pattern.split("%").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s\\S]*") + "$", "i").test(title);
const folded = (title: string) => new RegExp(FOLDED_TITLE.replace(/\\x([0-9A-F]{2})/g, (_, h: string) => `\\x${h}`)).test(title);

const TITLES = [
  "Canton Network settles its first tokenized repo",
  "digital-asset/daml: new commits pushed · Dec 23, 2026 10:15 AM EST",
  "hyperledger-labs/splice: pull request merged — Fix validator onboarding (#4211)",
  "S&P Global and Broadridge expand tokenized collateral on Canton",
  "Deutsche Börse, EquiLend, Goldman Sachs among firms to begin testing",
  "Fiùtur | Trust Infrastructure for the Transition Economy",
  "🚨 BIG NEWS FOR CANTON NETWORK! DRW and Marex have completed a trade",
  "Société Générale’s “FORGE” unit joins — and expands…",
  "Encryptus™ lists CC",
  "A very long headline about tokenized money market funds settling across several institutional venues on the Canton Network this quarter",
  "100% of Q4 volume: $CC, USDC & USYC",
  "",
];

describe("story lookup by slug", () => {
  it("finds every title through the word search or the folded-title check", () => {
    for (const title of TITLES) { const slug = feedSlug(title); expect(ilike(title, slugPattern(slug)) || folded(title) || !slugSearchComplete(slug, 0), title).toBe(true); }
    expect(slugSearchComplete("story", 0)).toBe(false); // a title with no letters is only found by reading every row
    expect(slugSearchComplete("canton-network", 200)).toBe(false);
  });
  it("uses every word of the slug, so dated activity titles are not lost among the day's other rows", () => {
    expect(slugPattern("digital-asset-daml-new-commits-pushed-dec-23-2026-10-15-am-est")).toBe("%digital%asset%daml%new%commits%pushed%dec%23%2026%10%15%am%est%");
  });
  it("keeps the folded-title check narrow: plain titles and common punctuation are not folded", () => {
    expect(folded("Canton Network settles its first tokenized repo — again · today…")).toBe(false);
    expect(folded("Deutsche Börse joins")).toBe(true);
  });
});
