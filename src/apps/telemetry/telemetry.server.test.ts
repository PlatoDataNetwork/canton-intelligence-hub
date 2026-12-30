import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, member: false as boolean | null, rpcError: false, offline: false, reads: 0 }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getUser: async () => (auth.user ? { data: { user: auth.user }, error: null } : { data: { user: null }, error: { name: auth.offline ? "AuthRetryableFetchError" : "AuthApiError" } }) },
  rpc: async () => (auth.rpcError ? { data: null, error: { message: "x" } } : { data: auth.member, error: null }),
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: async () => { auth.reads++; return { data: { total: 1 }, error: null }; }, from: () => { throw new Error("down"); } } }));
import { handleTelemetry } from "./telemetry.server";

const ask = (header?: string) => handleTelemetry(new Request("https://canton-signals.lovable.app/api/telemetry?range=7d", header ? { headers: { Authorization: header } } : {}));
beforeEach(() => {
  Object.assign(auth, { user: null, member: false, rpcError: false, offline: false, reads: 0 });
  vi.stubEnv("SUPABASE_URL", "http://db.test"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "k"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "s");
});

describe("who may read API telemetry", () => {
  it.each([undefined, "", "Basic abc", "Bearer", "Bearer not-a-session"])("answers 401 with no data to %j", async (header) => {
    const r = await ask(header), body = await r.json();
    expect(r.status).toBe(401);
    expect(Object.keys(body)).toEqual(["error"]);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(auth.reads).toBe(0);
  });
  it("refuses an account whose email isn't confirmed", async () => {
    auth.user = { id: "u" };
    expect((await ask("Bearer t")).status).toBe(403);
    expect(auth.reads).toBe(0);
  });
  it("refuses when the check itself fails or isn't set up", async () => {
    auth.user = { id: "u" }; auth.rpcError = true;
    expect((await ask("Bearer t")).status).toBe(503);
    auth.user = null; auth.offline = true;
    expect((await ask("Bearer t")).status).toBe(503);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    expect((await ask("Bearer t")).status).toBe(503);
    expect(auth.reads).toBe(0);
  });
  it("answers a member, naming datasets it couldn't read instead of showing zero", async () => {
    auth.user = { id: "u" }; auth.member = true;
    const r = await ask("Bearer t"), body = await r.json();
    expect(r.status).toBe(200);
    expect(body.range).toBe("7d");
    expect(body.datasets.find((d: { name: string }) => d.name === "Signals")).toMatchObject({ records: null, updated: null });
  });
});
