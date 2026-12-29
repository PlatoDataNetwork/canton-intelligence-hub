import { describe, expect, it } from "vitest";
import { briefingRows, formatBriefingPost, formatSignalPost, pickSignals, type FeedRow } from "@/lib/social-briefing";
import { socialHashtags } from "@/lib/social-hashtags";
import { xPostParts } from "@/lib/social-x";

const at = new Date("2026-11-26T13:00:00Z");
const row = (i: number, mins: number, type = "muse"): FeedRow => ({ url: `https://src.example/${i}`, title: `Story number ${i}`, description: `Canton Signal Feed (x) - First sentence ${i}. Second one.`, source_type: type, published_at: new Date(at.getTime() - mins * 60_000).toISOString() });

describe("social posts", () => {
  it("includes at least three hashtags and #InfinitiMarkets on every channel and post kind", () => {
    for (const channel of ["telegram", "linkedin", "x", "facebook"] as const) {
      for (const text of [formatSignalPost(row(1, 1), at, channel), formatBriefingPost([row(1, 1)], at, channel)]) {
        expect(text.match(/#[A-Za-z]+/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
        expect(text).toContain("#InfinitiMarkets");
      }
    }
  });
  it("selects relevant hashtags from the article topic", () => {
    expect(socialHashtags("Hypernative prevents security exploits")).toBe("#InfinitiMarkets #CantonNetwork #BlockchainSecurity");
    expect(socialHashtags("Tokenization of real-world assets")).toBe("#InfinitiMarkets #CantonNetwork #Tokenization");
    expect(socialHashtags("Stablecoin settlement payments")).toBe("#InfinitiMarkets #CantonNetwork #DigitalPayments");
  });
  it("picks at most 4 unposted articles and never GitHub", () => {
    const rows = [row(1, 1, "github"), row(2, 2), row(3, 3), row(4, 4), row(5, 5), row(6, 6)];
    expect(pickSignals(rows, new Set(["https://src.example/2"])).map((r) => r.url)).toEqual(["https://src.example/3", "https://src.example/4", "https://src.example/5", "https://src.example/6"]);
  });
  it("labels signal posts Canton Signals with Eastern date and time and the canton.w3ai.io link", () => {
    const t = formatSignalPost(row(2, 2), at, "telegram");
    expect(t.startsWith("Canton Signals >> Nov 26, 2026 · 8:00 AM EST")).toBe(true);
    expect(t).toContain("https://canton.w3ai.io/signals/story-number-2");
    expect(t).toContain("First sentence 2.");
    expect(t).not.toContain("Second one");
  });
  it("hourly briefing has 6 headlines from the past hour only, linking to canton.w3ai.io", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((i) => row(i, i * 5)).concat(row(9, 90));
    const pick = briefingRows(rows, at);
    expect(pick).toHaveLength(6);
    const t = formatBriefingPost(pick, at, "linkedin");
    expect(t.startsWith("Canton Briefings >> Nov 26, 2026 · 8:00 AM EST")).toBe(true);
    expect(t).not.toContain("Story number 9");
    expect(t.match(/canton\.w3ai\.io\/signals\//g)).toHaveLength(6);
  });
  it("drops an X story whose complete headline cannot fit instead of cutting it", () => {
    const long = { ...row(1, 1), title: "A ".repeat(200) + "end" };
    expect(xPostParts(formatBriefingPost([long], at, "x"))).toEqual([]);
  });
});

import { rowsForChannel as _rfc } from "@/lib/social-briefing";
describe("X trade pause", () => {
  const rows = [
    { url: "https://a.com/1", title: "Canton Coin price surges 20%", description: "", source_type: "web", published_at: null },
    { url: "https://a.com/2", title: "Bank joins Canton Network", description: "", source_type: "web", published_at: null },
  ];
  it("drops trade stories on X only", () => {
    expect(_rfc(rows, "x").map((r) => r.url)).toEqual(["https://a.com/2"]);
    expect(_rfc(rows, "telegram")).toHaveLength(2);
  });
});

describe("@CantonSignals X channel", () => {
  it("uses the same X format and trade pause as @infinitimarkets", async () => {
    const m = await import("@/lib/social-briefing");
    const row = { url: "https://a.com/1", title: "CC price surges", description: "Trading jumps.", source_type: "web", published_at: "2026-12-06T15:00:00Z" };
    const at = new Date("2026-12-06T15:05:00Z");
    expect(m.formatSignalPost(row, at, "x_canton")).toBe(m.formatSignalPost(row, at, "x"));
    expect(m.rowsForChannel([row], "x_canton")).toEqual([]);
  });
});

import { briefingSlotKey, briefingSlotKeyFor, SOCIAL_DEDUPE_WINDOW_MS } from "@/lib/social-briefing";
describe("social story retention", () => {
  it("keeps per-account story dedupe history for exactly 24 hours", () => {
    expect(SOCIAL_DEDUPE_WINDOW_MS).toBe(24 * 60 * 60 * 1000);
  });
});
describe("briefing slots", () => {
  it("maps every minute to its hourly :00 slot", () => {
    expect(briefingSlotKey(new Date("2026-12-08T11:00:04Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKey(new Date("2026-12-08T11:15:00Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKey(new Date("2026-12-08T11:30:00Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKey(new Date("2026-12-08T11:59:59Z"))).toBe("2026-12-08T11:00");
  });
  it("gives only @CantonSignals separate :00 and :30 slots", () => {
    expect(briefingSlotKeyFor("x_canton", new Date("2026-12-08T11:00:04Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKeyFor("x_canton", new Date("2026-12-08T11:29:59Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKeyFor("x_canton", new Date("2026-12-08T11:30:00Z"))).toBe("2026-12-08T11:30");
    expect(briefingSlotKeyFor("x_canton", new Date("2026-12-08T11:59:59Z"))).toBe("2026-12-08T11:30");
    expect(briefingSlotKeyFor("x", new Date("2026-12-08T11:30:00Z"))).toBe("2026-12-08T11:00");
    expect(briefingSlotKeyFor("x_infiniti", new Date("2026-12-08T11:30:00Z"))).toBe("2026-12-08T11:00");
  });
});
