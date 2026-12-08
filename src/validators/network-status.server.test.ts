import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
describe("official network observation resilience", () => {
  it("reads all six fixed feeds and caches successful observations", async () => {
    const fetcher = vi.fn(async (url: string) => url.endsWith("/info") ? Response.json({ network: url.includes("docs.test.") ? "testnet" : url.includes("docs.dev.") ? "devnet" : "mainnet", sv: { version: "0.10.5" } }) : new Response("SV Name, Scan URL, Version\nNode-1, https://scan.example.com, 0.10.5"));
    vi.stubGlobal("fetch", fetcher);
    const { readNetworkStatus } = await import("./network-status.server");
    const result = await readNetworkStatus();
    expect(result.map((n) => [n.network, n.nodes.length, n.stale])).toEqual([["mainnet", 1, false], ["testnet", 1, false], ["devnet", 1, false]]);
    await readNetworkStatus();
    expect(fetcher).toHaveBeenCalledTimes(6);
  });
  it("keeps dated official startup snapshots when the source is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const { readNetworkStatus } = await import("./network-status.server");
    const result = await readNetworkStatus();
    expect(result.map((n) => [n.network, n.nodes.length, n.stale])).toEqual([["mainnet", 13, true], ["testnet", 13, true], ["devnet", 14, true]]);
    expect(result.every((n) => n.capturedAt && n.error)).toBe(true);
  });
  it("does not relabel an incomplete official response as fresh", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({})));
    const { readNetworkStatus } = await import("./network-status.server");
    expect((await readNetworkStatus()).every((n) => n.stale)).toBe(true);
  });
});