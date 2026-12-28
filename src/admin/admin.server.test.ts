import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Accounts by token. `crm` stands for a CRM team member: signed in, but public.has_role(user, 'admin') is false. */
const T = { admin: "h.admin.s", crm: "h.crm.s", user: "h.user.s", expired: "h.expired.s", down: "h.down.s" };
const start = vi.hoisted(() => ({ request: null as Request | null, status: 200, headers: {} as Record<string, string> }));
const touched = vi.hoisted(() => vi.fn());
const roleCheck = vi.hoisted(() => vi.fn());

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getUser: async (token: string) => token === "h.expired.s" ? { data: { user: null }, error: { status: 403, message: "token is expired" } }
    : token === "h.down.s" ? { data: { user: null }, error: { status: 0, message: "fetch failed" } }
    : { data: { user: { id: token } }, error: null } },
  rpc: async (name: string, args: { _user_id: string; _role: string }) => { roleCheck(name, args); return { data: args._user_id === "h.admin.s", error: null }; },
}) }));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => start.request,
  setResponseStatus: (s: number) => { start.status = s; },
  setResponseHeader: (k: string, v: string) => { start.headers[k] = v; },
}));
const answer = (name: string) => async () => { touched(name); return { secret: name }; };
vi.mock("@/xdata/x-history.server", () => ({ readXView: answer("view"), readXPosts: answer("posts"), refreshXView: answer("refresh"), kickXStep: async () => {} }));
vi.mock("@/seo/x-video.server", () => ({ readXVideo: answer("video") }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: async () => { touched("crawlers"); return { data: { hits: 1 }, error: null }; } } }));
vi.mock("@/seo/admin-analytics.server", () => ({ analyticsBundle: answer("bundle"), webAudit: () => { touched("audit"); return { web: 1 }; }, liveHealth: answer("health"), refreshNow: answer("pull") }));

import { ADMIN_UPSTREAM, adminCall, adminRoute, bearerToken } from "./admin.server";

type Handler = (a: { request: Request }) => Promise<Response>;
const handlers = (r: unknown) => (r as { options: { server: { handlers: Record<string, Handler> } } }).options.server.handlers;
const routes: Record<string, () => Promise<{ Route: unknown }>> = {
  "/api/public/x-data": () => import("@/routes/api/public/x-data"),
  "/api/public/x-video-results": () => import("@/routes/api/public/x-video-results"),
  "/api/public/crawler-visits": () => import("@/routes/api/public/crawler-visits"),
  "/api/public/botric-proxy": () => import("@/routes/api/public/botric-proxy"),
};
const ENDPOINTS: Array<[string, string]> = [
  ["GET", "/api/public/x-data"], ["GET", "/api/public/x-data?refresh=1"], ["GET", "/api/public/x-data?before=123&limit=10"],
  ["GET", "/api/public/x-video-results"], ["GET", "/api/public/crawler-visits?days=30"],
  ["GET", "/api/public/botric-proxy"], ["GET", "/api/public/botric-proxy?part=audit"], ["GET", "/api/public/botric-proxy?part=health"], ["POST", "/api/public/botric-proxy"],
];
const ask = (method: string, path: string, token?: string, host = ADMIN_UPSTREAM) =>
  new Request(host + path, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });
const call = async (method: string, path: string, token?: string, host?: string) =>
  handlers((await routes[path.split("?")[0]!]!()).Route)[method]!({ request: ask(method, path, token, host) });

const logs: unknown[][] = [];
beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://db.example.com"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  touched.mockClear(); roleCheck.mockClear(); logs.length = 0; start.status = 200; start.headers = {};
  for (const m of ["log", "info", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation((...a) => { logs.push(a); });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe.each(ENDPOINTS)("%s %s", (method, path) => {
  it.each([["signed out", undefined, 401], ["expired token", T.expired, 401], ["signed in without the role", T.user, 403], ["CRM member without the role", T.crm, 403], ["check unavailable", T.down, 503]] as const)(
    "refuses %s without data", async (_who, token, status) => {
      const r = await call(method, path, token);
      expect(r.status).toBe(status);
      expect(Object.keys(await r.json())).toEqual(["error"]);
      expect(r.headers.get("cache-control")).toBe("private, no-store");
      expect(touched).not.toHaveBeenCalled();
    });
  it("answers an administrator, uncached and closed to other sites", async () => {
    const r = await call(method, path, T.admin);
    expect(r.status).toBe(200);
    expect(touched).toHaveBeenCalledTimes(1);
    expect(roleCheck).toHaveBeenCalledWith("has_role", { _user_id: T.admin, _role: "admin" });
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(r.headers.get("access-control-allow-origin")).toBeNull();
  });
  it("on canton.w3ai.io passes the token in the header to the main host only", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const seen = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ error: "no" }, { status: 403, headers: { "Cache-Control": "public, max-age=60" } }));
    vi.stubGlobal("fetch", seen);
    const r = await call(method, path, T.admin, "https://canton.w3ai.io");
    expect(r.status).toBe(403);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(seen).toHaveBeenCalledTimes(1);
    const [url, init] = seen.mock.calls[0]!;
    expect(url).toBe("https://canton-signals.lovable.app" + path);
    expect(url).not.toContain(T.admin);
    expect(init).toMatchObject({ method, redirect: "manual", headers: { Authorization: `Bearer ${T.admin}` } });
    expect(touched).not.toHaveBeenCalled();
    expect((await call(method, path, undefined, "https://canton.w3ai.io")).status).toBe(401);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

describe("adminCall (server functions)", () => {
  const local = async () => { touched("local"); return { ok: 1 }; };
  it.each([[undefined, 401], [T.expired, 401], [T.crm, 403]] as const)("refuses %s", async (token, status) => {
    start.request = ask("GET", "/_serverFn/x", token);
    await expect(adminCall("/api/public/x-data", local)).rejects.toThrow();
    expect(start.status).toBe(status);
    expect(start.headers["Cache-Control"]).toBe("private, no-store");
    expect(touched).not.toHaveBeenCalled();
  });
  it("reads for an administrator", async () => {
    start.request = ask("GET", "/_serverFn/x", T.admin);
    await expect(adminCall("/api/public/x-data", local)).resolves.toEqual({ ok: 1 });
  });
  it("keeps the main host's refusal on canton.w3ai.io and never reads locally there", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "no" }, { status: 401 })));
    start.request = ask("GET", "/_serverFn/x", T.expired);
    await expect(adminCall("/api/public/x-data", local)).rejects.toThrow("Sign in");
    expect(start.status).toBe(401);
    expect(touched).not.toHaveBeenCalled();
  });
});

it("never accepts a token from an address, and never logs one", async () => {
  expect(bearerToken(new Request(`https://x.example/api?access_token=${T.admin}`))).toBeNull();
  const r = await adminRoute(ask("GET", "/api/public/x-data", T.admin), async () => { throw new Error("boom"); }).catch((e: Error) => e);
  expect(String(r)).not.toContain(T.admin);
  for (const [m, p] of ENDPOINTS) await call(m, p, T.expired);
  expect(JSON.stringify(logs)).not.toMatch(/h\.\w+\.s/);
});
