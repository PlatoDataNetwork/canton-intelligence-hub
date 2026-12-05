import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportAccess } from "./export-auth";
import { guard } from "./guard";

const mocks = vi.hoisted(() => {
  const chain = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn() };
  for (const method of ["select", "eq", "is"] as const) chain[method].mockReturnValue(chain);
  return { chain, rpc: vi.fn(), from: vi.fn(() => chain) };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));
const request = () => new Request("https://canton.w3ai.io/api/public/v2/projects", { headers: { "x-api-key": "csk_" + "a".repeat(32) } });

describe("production API access invariants", () => {
  beforeEach(() => vi.clearAllMocks());
  it("requires a valid non-revoked hashed key for exports without consuming standard quotas", async () => {
    mocks.chain.maybeSingle.mockResolvedValue({ data: { id: "key-1" }, error: null });
    expect(await exportAccess(request())).toBeNull();
    expect(mocks.chain.eq).toHaveBeenCalledWith("key_hash", expect.stringMatching(/^[a-f0-9]{64}$/));
    expect(mocks.chain.is).toHaveBeenCalledWith("revoked_at", null);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("rejects revoked or unknown export keys", async () => {
    mocks.chain.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect((await exportAccess(request()))?.status).toBe(401);
  });
  it("uses atomic standard-request quotas and propagates typed rate-limit errors", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ allowed: false, reason: "rate_limited_minute", minute_remaining: 0, day_remaining: 4999 }], error: null });
    const result = await guard(request());
    expect(mocks.rpc).toHaveBeenCalledWith("api_consume", { _key_hash: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("Quota unexpectedly allowed");
    expect(result.res.status).toBe(429);
    expect(result.res.headers.get("retry-after")).toBe("60");
    expect((await result.res.json()).error.code).toBe("rate_limited_minute");
  });
});