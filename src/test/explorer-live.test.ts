import { describe, expect, it, vi } from "vitest";
import { createExplorerProxy } from "@/lib/explorer-proxy";
import { EXPLORER_HOP, createLiveExplorer } from "@/lib/explorer-live";

const SEEDED = "2026-12-06T08:00:00.000Z", NOW = Date.parse("2026-12-27T12:00:00Z");
const seed = { capturedAt: SEEDED, data: { stats: { total_transaction: 617_995_607 } } };
const live = (total: number, at = new Date(NOW - 20_000).toISOString(), extra: Record<string, string> = {}) => new Response(JSON.stringify({ total_transaction: total }), { headers: { "X-Observed-At": at, ...extra } });
/** One fetch stands in for both Lighthouse and the Lovable host, so a test can see every outbound call. */
function setup(answer: (url: string) => Response | Promise<Response>) {
  const calls: { url: string; hop: string | null }[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { const url = String(input); calls.push({ url, hop: new Headers(init?.headers).get(EXPLORER_HOP) }); return answer(url); }) as unknown as typeof fetch;
  const read = createLiveExplorer(createExplorerProxy(seed, fetcher, () => NOW), { fetcher, now: () => NOW });
  return { read, calls };
}
const ask = (query: string, host = "canton.w3ai.io", headers: Record<string, string> = {}) => new Request(`https://${host}/api/public/explorer?${query}`, { headers });

describe("live Explorer data on every host", () => {
  it("reads the Lovable host when this host has no key, and forwards only the checked query", async () => {
    const { read, calls } = setup(() => live(632_615_060));
    const r = await read(ask("p=stats&evil=1&limit=25"), undefined);
    expect((await r.json()).total_transaction).toBe(632_615_060);
    expect(r.headers.get("X-Observed-At")).toBe(new Date(NOW - 20_000).toISOString());
    expect(r.headers.get("X-Stale")).toBeNull();
    expect(calls).toEqual([{ url: "https://canton-signals.lovable.app/api/public/explorer?p=stats&limit=25", hop: "1" }]);
  });
  it("reads the Lovable host when this host's own answer is stale", async () => {
    const { read, calls } = setup((url) => (url.includes("lighthouse") ? new Response("", { status: 429 }) : live(632_615_060)));
    const r = await read(ask("p=stats"), "key");
    expect((await r.json()).total_transaction).toBe(632_615_060);
    expect(calls.map((c) => new URL(c.url).hostname)).toEqual(["lighthouse.cantonloop.com", "canton-signals.lovable.app"]);
  });
  it("answers from its own key without asking the other host", async () => {
    const { read, calls } = setup(() => Response.json({ total_transaction: 700 }));
    expect((await (await read(ask("p=stats"), "key")).json()).total_transaction).toBe(700);
    expect(calls.map((c) => new URL(c.url).hostname)).toEqual(["lighthouse.cantonloop.com"]);
  });
  it("never forwards to itself or forwards a forwarded request", async () => {
    const { read, calls } = setup(() => live(1));
    const own = await read(ask("p=stats", "canton-signals.lovable.app"), undefined);
    const hopped = await read(ask("p=stats", "canton.w3ai.io", { [EXPLORER_HOP]: "1" }), undefined);
    for (const r of [own, hopped]) { expect(r.headers.get("X-Stale")).toBe("1"); expect((await r.json()).total_transaction).toBe(617_995_607); }
    expect(calls).toEqual([]);
  });
  it("refuses an unknown path or a bad filter before any read", async () => {
    const { read, calls } = setup(() => live(1));
    expect((await read(ask("p=admin/keys"), "key")).status).toBe(400);
    expect((await read(ask("p=../secrets"), undefined)).status).toBe(400);
    expect((await read(ask("p=dev-fund/grants&limit=9999"), undefined)).status).toBe(400);
    expect(calls).toEqual([]);
  });
  it("falls back to the dated snapshot only when both fail, and says so", async () => {
    const { read } = setup(() => new Response("", { status: 503 }));
    const r = await read(ask("p=stats"), "key");
    expect(r.headers.get("X-Stale")).toBe("1");
    expect(r.headers.get("X-Observed-At")).toBe(SEEDED);
    expect((await r.json()).total_transaction).toBe(617_995_607);
    expect((await read(ask("p=transfers&limit=25"), undefined)).status).toBe(503);
  });
  it("keeps the other host's stale mark and observation time", async () => {
    const at = "2026-12-27T09:00:00.000Z", { read } = setup(() => live(630_000_000, at, { "X-Stale": "1" }));
    const r = await read(ask("p=stats"), undefined);
    expect(r.headers.get("X-Stale")).toBe("1");
    expect(r.headers.get("X-Observed-At")).toBe(at);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
  });
  it("shares one read between visitors polling together and reuses it briefly", async () => {
    let release: ((r: Response) => void) | undefined;
    const { read, calls } = setup(() => new Promise<Response>((r) => { release = r; }));
    const a = read(ask("p=transfers&limit=25"), undefined), b = read(ask("p=transfers&limit=25"), undefined);
    await vi.waitFor(() => expect(release).toBeDefined());
    release?.(new Response(JSON.stringify({ transfers: [{ id: 9 }] }), { headers: { "X-Observed-At": new Date(NOW).toISOString() } }));
    expect((await (await a).json()).transfers[0].id).toBe(9);
    expect((await (await b).json()).transfers[0].id).toBe(9);
    expect((await (await read(ask("p=transfers&limit=25"), undefined)).json()).transfers[0].id).toBe(9);
    expect(calls).toHaveLength(1);
  });
});
