import { afterEach, beforeEach, expect, it, vi } from "vitest";
beforeEach(() => { vi.resetModules(); vi.stubEnv("COINGECKO_API_KEY", "test-key"); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("corrects a Pro key's Demo request and reuses only the settled plan hint", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ error_code: 10010 }, { status: 400 }))
    .mockResolvedValue(Response.json([]));
  vi.stubGlobal("fetch", fetcher);
  const { fetchCoinGecko } = await import("./coingecko.server");
  expect((await fetchCoinGecko("/coins/markets")).ok).toBe(true);
  expect(fetcher.mock.calls[0]?.[0]).toBe("https://api.coingecko.com/api/v3/coins/markets");
  expect(fetcher.mock.calls[1]?.[0]).toBe("https://pro-api.coingecko.com/api/v3/coins/markets");
  expect(fetcher.mock.calls[1]?.[1].headers["x-cg-pro-api-key"]).toBe("test-key");
  await fetchCoinGecko("/derivatives");
  expect(fetcher.mock.calls[2]?.[0]).toBe("https://pro-api.coingecko.com/api/v3/derivatives");
});

it("keeps Demo keys on the Demo host", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json([]));
  vi.stubGlobal("fetch", fetcher);
  const { fetchCoinGecko } = await import("./coingecko.server");
  await fetchCoinGecko("/coins/chainlink");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0]?.[1].headers["x-cg-demo-api-key"]).toBe("test-key");
});

it("does not retry invalid credentials or rate limits", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ error_code: 10002 }, { status: 429 }));
  vi.stubGlobal("fetch", fetcher);
  const { fetchCoinGecko } = await import("./coingecko.server");
  expect((await fetchCoinGecko("/coins/chainlink")).status).toBe(429);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("corrects a subsequently replaced Demo key with only one retry", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ error_code: 10010 }, { status: 400 }))
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json({ error_code: 10011 }, { status: 400 }))
    .mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal("fetch", fetcher);
  const { fetchCoinGecko } = await import("./coingecko.server");
  await fetchCoinGecko("/coins/markets");
  expect((await fetchCoinGecko("/coins/markets")).ok).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(fetcher.mock.calls[3]?.[0]).toBe("https://api.coingecko.com/api/v3/coins/markets");
});