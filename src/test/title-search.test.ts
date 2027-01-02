import { afterEach, describe, expect, it, vi } from "vitest";
import { searchTitle, titleQueries } from "@/research/youcom.server";

const TITLE = "Solana Ecosystem: 2026 Year in Review and Outlook for 2027";
const reply = (urls: string[]) => Response.json({ results: { web: urls.map((url) => ({ url, title: url })) } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("web results for a page title", () => {
  it("asks for the exact title first, then plainer wordings of it", () => {
    expect(titleQueries(TITLE)).toEqual([TITLE, "Solana Ecosystem: 2026 Year in Review", "Solana 2026 Year in Review"]);
    expect(titleQueries("Cardano Ecosystem inTokenization")).toEqual(["Cardano Ecosystem inTokenization", "Cardano tokenization"]);
    expect(titleQueries("Kraken lists a new token")).toEqual(["Kraken lists a new token"]);
    expect(titleQueries("Helicon")).toEqual(["Helicon"]);
  });

  it("searches again only while nothing was found", async () => {
    vi.stubEnv("YOU_API_KEY", "test");
    const asked: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      asked.push((JSON.parse(String(init.body)) as { query: string }).query);
      return asked.length === 1 ? reply([]) : reply(["https://example.com/solana"]);
    }));
    expect((await searchTitle(TITLE)).map((s) => s.url)).toEqual(["https://example.com/solana"]);
    expect(asked).toEqual([TITLE, "Solana Ecosystem: 2026 Year in Review"]);
  });
});
