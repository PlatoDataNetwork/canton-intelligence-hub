import { describe, expect, it } from "vitest";
import { DAILY_MAX, DAILY_MAX_PER_HOST, judgeStory, pickStories, sameEvent, type GateConfig, type GateStory } from "./story-gate";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const cfg: GateConfig = { network: /\bSolana\b|\$SOL\b/i, officialHosts: /(^|\.)solana\.com$/i, mediaIds: new Set(["comicbook"]) };
const companies = [{ id: "comicbook", name: "ComicBook", distinctive: true }, { id: "thorchain", name: "Thorchain", distinctive: true }, { id: "gate", name: "Gate" }, { id: "meta", name: "Meta" }, { id: "dfns", name: "Dfns", distinctive: true }];
const story = (over: Partial<GateStory>): GateStory => ({ url: "https://example.com/news/a", host: "example.com", title: "A headline about something", description: "", projectIds: [], ownSite: false, publishedAt: "2026-12-24T08:00:00Z", ...over });
const judge = (over: Partial<GateStory>) => judgeStory(story(over), companies, cfg, NOW);

describe("judgeStory", () => {
  it("keeps stories about the network", () => {
    expect(judge({ title: "Solana validators approve a new upgrade" }).ok).toBe(true);
    expect(judge({ title: "Raydium volume climbs again this week", body: "Solana ".repeat(3) + "x".repeat(1000) }).ok).toBe(true);
  });
  it("drops a media company's own output unless it is about the network", () => {
    const base = { projectIds: ["comicbook"], ownSite: true, host: "comicbook.com" };
    expect(judge({ ...base, title: "ComicBook picks the best anime of the year" }).ok).toBe(false);
    expect(judge({ ...base, title: "Marvel launches collectibles on Solana this week" }).ok).toBe(true);
  });
  it("keeps real company news and drops passing mentions and non-crypto news", () => {
    expect(judge({ projectIds: ["thorchain"], ownSite: true, title: "THORChain Protocol Upgrade v3.22" }).ok).toBe(true);
    expect(judge({ projectIds: ["dfns"], ownSite: true, title: "Partnering with StraitsX today", description: "Stablecoin wallets for banks" }).ok).toBe(true);
    expect(judge({ projectIds: ["dfns"], ownSite: true, title: "Stablecoin payments are growing quickly" }).ok).toBe(false);
    expect(judge({ projectIds: ["gate"], title: "Regulators open the gate to stablecoins" }).ok).toBe(false);
    expect(judge({ projectIds: ["meta"], title: "New action game arrives on Meta Quest" }).ok).toBe(false);
  });
  it("drops stories that only list the network among others", () => {
    const title = "BlackRock Sets High Bar for XRP, Solana ETFs While Expanding Tokenization";
    const filler = "The fund manager reviews demand and liquidity for each product. ".repeat(20);
    expect(judge({ title, body: "XRP, Solana or Avalanche. Bitcoin Bitcoin Bitcoin " + filler }).reason).toBe("network only listed among others");
    expect(judge({ title, body: "Solana ".repeat(6) + "XRP XRP " + filler }).ok).toBe(true);
    expect(judge({ title }).score).toBeLessThan(judge({ title: "Solana validators approve a new upgrade" }).score);
    expect(judge({ title: "Uniswap opens trading on Solana", body: "Solana Solana Solana Ethereum " + filler }).ok).toBe(true);
    expect(judge({ title: "Solana Foundation funds audits as SOL recovers" }).score).toBe(80);
    expect(judge({ title: "Bitcoin and Ether fall as Solana slips", description: "", body: "Bitcoin ".repeat(9) + "Solana ".repeat(4) + filler }).ok).toBe(false);
  });
  it("drops page types that are not news", () => {
    for (const title of ["Solana price prediction for 2027", "How to stake SOL on Solana", "What is Solana and why it matters", "Top 10 Solana wallets this year"]) expect(judge({ title }).ok, title).toBe(false);
    expect(judge({ title: "ENTER · SOL/USDC (meteora-dlmm) — 94% confidence", description: "Solana pool" }).reason).toBe("automated trade call");
    expect(judge({ title: "Solana wallet question answered here", host: "support.example.com" }).ok).toBe(false);
  });
  it("drops old, undated and thin stories", () => {
    expect(judge({ title: "Solana upgrade goes live", publishedAt: "2026-12-01T00:00:00Z" }).ok).toBe(false);
    expect(judge({ title: "Solana upgrade goes live", publishedAt: null }).ok).toBe(false);
    expect(judge({ title: "Solana upgrade goes live", body: "Short." }).ok).toBe(false);
  });
});

describe("pickStories", () => {
  const c = (i: number, host = `h${i}.com`, score = 50) => ({ url: `https://${host}/${i}`, host, title: `alpha${i} bravo${i} charlie${i} delta${i}`, score, publishedAt: "2026-12-24T08:00:00Z" });
  it("takes the strongest stories first", () => { expect(pickStories([c(1), c(2, "h2.com", 90)], [], 1)[0]!.score).toBe(90); });
  it("limits each publisher and the day", () => {
    expect(pickStories(Array.from({ length: 9 }, (_, i) => c(i, "one.com")), [], 9)).toHaveLength(DAILY_MAX_PER_HOST);
    expect(pickStories([c(1)], Array.from({ length: DAILY_MAX }, (_, i) => ({ host: `x${i}`, title: `t${i}` })), 2)).toHaveLength(0);
  });
  it("writes one story per event", () => {
    expect(sameEvent("Raydium Tokenized Stocks Hit $10 Billion, Mostly After Hours", "Raydium (RAY) Tokenized Stocks Hit $10 Billion Mostly After Hours")).toBe(true);
    expect(sameEvent("Solana validators approve upgrade", "Kraken lists shares on Solana")).toBe(false);
  });
});
