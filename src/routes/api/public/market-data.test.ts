import { describe, expect, it } from "vitest";
import { isAllowedMarketAsset } from "./market-data";

describe("company-selected catalog asset access", () => {
  it("accepts a catalog asset outside the CIPX list for market metrics and chart history", async () => {
    expect(await isAllowedMarketAsset("bitcoin", "markets")).toBe(true);
    expect(await isAllowedMarketAsset("bitcoin", "chart")).toBe(true);
  });
  it("does not open expensive profile or intraday reads to arbitrary catalog selections", async () => {
    expect(await isAllowedMarketAsset("bitcoin", "coin")).toBe(false);
    expect(await isAllowedMarketAsset("bitcoin", "intraday")).toBe(false);
    expect(await isAllowedMarketAsset("bitcoin", "ohlc")).toBe(false);
  });
  it("supports the catalog's underscore and long-form asset IDs", async () => {
    expect(await isAllowedMarketAsset("hive_dollar", "markets")).toBe(true);
    expect(await isAllowedMarketAsset("global-x-funds-global-x-robotics-artificial-intelligence-etf-dinari-tokenized-etf", "chart")).toBe(true);
  });
  it("rejects unknown assets and injected provider paths", async () => {
    expect(await isAllowedMarketAsset("not-a-real-canton-asset-xyz", "markets")).toBe(false);
    expect(await isAllowedMarketAsset("bitcoin/../../coins", "chart")).toBe(false);
    expect(await isAllowedMarketAsset("bitcoin&ids=ethereum", "markets")).toBe(false);
  });
  it("keeps existing priced-asset access working", async () => {
    expect(await isAllowedMarketAsset("canton-network", "markets")).toBe(true);
    expect(await isAllowedMarketAsset("canton-network", "coin")).toBe(true);
  });
});