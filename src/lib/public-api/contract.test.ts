import { describe, expect, it, vi } from "vitest";
import { apiJson, readKey } from "./core";
import { guard, protectedGet } from "./guard";
import { exportAccess } from "./export-auth";
import { handleSignalDownload, handleSignals } from "./handlers";
import { API_ERRORS } from "./errors";
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: vi.fn(async () => ({ data: [{ allowed: true, reason: "ok", minute_remaining: 59, day_remaining: 4999 }], error: null })) } }));
describe("shared authentication and conditional responses", () => {
  it.each(["x-api-key", "authorization"])("classifies bogus %s credentials as invalid, not missing", async header => {
    const request = new Request("https://canton.w3ai.io/api/public/v2/signals", { headers: { [header]: header === "authorization" ? "Bearer bogus" : "bogus" } });
    const standard = await guard(request);
    if (standard.ok) throw new Error("Bogus key allowed");
    const exported = await exportAccess(request);
    expect(await standard.res.json()).toEqual({ error: { code: "invalid_api_key", message: API_ERRORS.invalid_api_key } });
    expect(await exported?.json()).toEqual({ error: { code: "invalid_api_key", message: API_ERRORS.invalid_api_key } });
    expect(readKey(request)).toBe("bogus");
  });
  it("uses identical missing-key messages on standard and export routes", async () => {
    const req = new Request("https://canton.w3ai.io/api/public/v2/projects");
    const result = await guard(req);
    if (result.ok) throw new Error("Missing key allowed");
    expect(await result.res.json()).toEqual(await (await exportAccess(req))?.json());
  });
  it("a successful keyed read carries ETag and both atomic quota headers, and replays as 304", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only");
    const headers = { authorization: `Bearer csk_${"a".repeat(32)}` };
    const handler = protectedGet(() => ({ data: ["production-shaped"] }));
    const response = await handler({ request: new Request("https://canton.w3ai.io/api/public/v2/projects", { headers }), params: {} });
    expect(response.status).toBe(200);
    const etag = response.headers.get("etag");
    expect(etag).toMatch(/^W\//);
    expect(response.headers.get("x-ratelimit-remaining-minute")).toBe("59");
    expect(response.headers.get("x-ratelimit-remaining-day")).toBe("4999");
    const cached = await handler({ request: new Request("https://canton.w3ai.io/api/public/v2/projects", { headers: { ...headers, "if-none-match": etag ?? "" } }), params: {} });
    expect(cached.status).toBe(304);
    expect(await cached.text()).toBe("");
    vi.unstubAllEnvs();
  });
  it("authenticates export and legacy signal requests before validating invalid parameters", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only");
    for (const query of ["limit=101", "page=0", "since=invalid"]) {
      const response = await handleSignals({ request: new Request(`https://canton.w3ai.io/api/public/v2/signals?${query}`) });
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("missing_api_key");
    }
    const legacy = await handleSignals({ request: new Request("https://canton.w3ai.io/api/public/v2/signals?type=github&limit=99999") });
    expect(legacy.status).toBe(401);
    const download = await handleSignalDownload({ request: new Request("https://canton.w3ai.io/api/public/v2/signals/download/data.invalid?limit=999"), params: { format: "invalid" } });
    expect(download.status).toBe(401);
    vi.unstubAllEnvs();
  });
  it("buffers UTF-8 JSON with correct content length and honors cache overrides", async () => {
    const response = await apiJson(new Request("https://canton.w3ai.io"), { title: "Canton · Signals" }, { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" });
    expect(Number(response.headers.get("content-length"))).toBe(new TextEncoder().encode(await response.text()).byteLength);
    expect(response.headers.get("cache-control")).toContain("s-maxage=30");
  });
});
