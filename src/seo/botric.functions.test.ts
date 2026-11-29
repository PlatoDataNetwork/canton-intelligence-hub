import { describe, expect, it, vi } from "vitest";
import { fetchExternalBotric } from "./botric.functions";

describe("external Analytics forwarding", () => {
  it("reuses the configured secure proxy origin without sending credentials elsewhere", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ fetchedAt: "2026-11-29T07:00:00Z" }), { status: 200 }));
    const result = await fetchExternalBotric("https://example.com/api/public/agent-proxy", "test-secret", fetcher);
    expect(result?.fetchedAt).toBe("2026-11-29T07:00:00Z");
    expect(fetcher).toHaveBeenCalledWith("https://example.com/api/public/botric-proxy", {
      headers: { "X-AI-Proxy-Secret": "test-secret", Accept: "application/json" },
      redirect: "manual",
    });
  });

  it("does not make an unauthenticated request when proxy configuration is missing", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(fetchExternalBotric(undefined, "test-secret", fetcher)).resolves.toBeNull();
    await expect(fetchExternalBotric("https://example.com/api/public/agent-proxy", undefined, fetcher)).resolves.toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("surfaces a failed upstream read instead of showing stale data as fresh", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("Unavailable", { status: 502 }));
    await expect(fetchExternalBotric("https://example.com/api/public/agent-proxy", "test-secret", fetcher)).rejects.toThrow("Analytics data request failed [502]");
  });
});
