import { afterEach, describe, expect, it, vi } from "vitest";

/** Stock quotes and charts must work with no TWELVEDATA_API_KEY: Bitcoin from CoinGecko, stocks from Yahoo. */
const yahoo = (symbol: string, price: number) => ({
  chart: {
    result: [{
      meta: { symbol, currency: "USD", regularMarketPrice: price, previousClose: price - 1, exchangeName: "NMS" },
      timestamp: [1797000000, 1797086400],
      indicators: { quote: [{ open: [price - 2, price - 1], high: [price, price], low: [price - 3, price - 2], close: [price - 1, price], volume: [10, 20] }] },
    }],
  },
});

function mockFetch() {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("coingecko.com")) {
      return Response.json([{ id: "bitcoin", name: "Bitcoin", current_price: 100_000, price_change_24h: 1_000, price_change_percentage_24h: 1.01, high_24h: 101_000, low_24h: 98_000, total_volume: 5, last_updated: "2026-12-18T10:00:00Z" }]);
    }
    if (url.includes("finance.yahoo.com")) return Response.json(yahoo(url.includes("/MSTR") ? "MSTR" : "X", 58.8));
    return new Response("unexpected", { status: 500 });
  }));
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("stock quotes without a Twelve Data key", () => {
  it("prices Bitcoin from CoinGecko and MSTR from Yahoo", async () => {
    vi.stubEnv("TWELVEDATA_API_KEY", "");
    const calls = mockFetch();
    const handler = (await import("@/sip/server/td-quotes")).default;
    const res = await handler(new Request("https://x.test/api/public/sip/td-quotes?symbols=BTC-USD,MSTR"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.unavailable).toEqual([]);
    expect(body.quotes.find((q: { symbol: string }) => q.symbol === "BTC-USD")).toMatchObject({ regularMarketPrice: 100_000, fullExchangeName: "CoinGecko" });
    expect(body.quotes.find((q: { symbol: string }) => q.symbol === "MSTR")).toMatchObject({ regularMarketPrice: 58.8 });
    expect(calls.some((u) => u.includes("twelvedata"))).toBe(false);
  });

  it("draws charts from Yahoo", async () => {
    vi.stubEnv("TWELVEDATA_API_KEY", "");
    const calls = mockFetch();
    const handler = (await import("@/sip/server/td-chart")).default;
    const res = await handler(new Request("https://x.test/api/public/sip/td-chart?symbol=MSTR&range=1mo"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.provider).toBe("yahoo");
    expect(body.candles.length).toBe(2);
    expect(calls.some((u) => u.includes("twelvedata"))).toBe(false);
  });
});
