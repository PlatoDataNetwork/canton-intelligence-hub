/* The one server-side check for the administrator area. Every server function and API route that serves only
   /admin pages goes through `adminCall` or `adminRoute`: no valid token answers 401, a signed-in account without
   the `admin` role answers 403, and a check that cannot run answers 503. Data is read only after the check.

   canton.w3ai.io runs without the service role key. There the caller's own token is passed on in the
   Authorization header to ADMIN_UPSTREAM, the only host it is ever sent to, and the check runs there.
   Never log the token, put it in an address, or follow a redirect with it. */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const ADMIN_UPSTREAM = "https://canton-signals.lovable.app";
export const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", Vary: "Authorization" } as const;

const MESSAGE: Record<number, string> = {
  401: "Sign in as an administrator to see this.",
  403: "Administrator access required.",
  503: "This is unavailable right now. Try again shortly.",
};

export class AdminRefusal extends Error {
  constructor(readonly status: number) {
    super(MESSAGE[status] ?? MESSAGE[503]);
    this.name = "AdminRefusal";
  }
}

/** The access token from the Authorization header, or null. Tokens in addresses are never accepted. */
export function bearerToken(request: Request): string | null {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  return token && token.split(".").length === 3 ? token : null;
}

const external = () => !process.env["SUPABASE_SERVICE_ROLE_KEY"] || !process.env["SUPABASE_URL"];

/** Checks the token with the sign-in service, then the role with public.has_role, as the caller. */
async function verifyLocally(token: string): Promise<void> {
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new AdminRefusal(503);
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error && (!error.status || error.status >= 500 || error.status === 429)) throw new AdminRefusal(503);
  if (error || !data.user) throw new AdminRefusal(401);
  const role = await db.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
  if (role.error) throw new AdminRefusal(503);
  if (role.data !== true) throw new AdminRefusal(403);
}

async function askUpstream(token: string, path: string, method: "GET" | "POST"): Promise<Response> {
  try {
    return await fetch(ADMIN_UPSTREAM + path, {
      method, redirect: "manual", cache: "no-store",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new AdminRefusal(503);
  }
}

/** For server functions: `path` is the API address that serves the same data on the upstream host. */
export async function adminCall<T>(path: string, local: () => Promise<T>, method: "GET" | "POST" = "GET"): Promise<T> {
  const { getRequest, setResponseHeader, setResponseStatus } = await import("@tanstack/react-start/server");
  for (const [k, v] of Object.entries(PRIVATE_HEADERS)) setResponseHeader(k as "Vary", v);
  try {
    const token = bearerToken(getRequest());
    if (!token) throw new AdminRefusal(401);
    if (!external()) {
      await verifyLocally(token);
      return await local();
    }
    const r = await askUpstream(token, path, method);
    if (!r.ok) throw new AdminRefusal(r.status === 401 || r.status === 403 ? r.status : 503);
    return (await r.json()) as T;
  } catch (error) {
    if (error instanceof AdminRefusal) setResponseStatus(error.status);
    throw error;
  }
}

const refuse = (status: number) => Response.json({ error: new AdminRefusal(status).message }, { status, headers: PRIVATE_HEADERS });

/** For API routes: runs `local` only for an administrator, and never lets the answer be cached or shared. */
export async function adminRoute(request: Request, local: () => Promise<Response>): Promise<Response> {
  try {
    const token = bearerToken(request);
    if (!token) return refuse(401);
    if (external()) {
      const url = new URL(request.url);
      if (url.origin === ADMIN_UPSTREAM) return refuse(503);
      const r = await askUpstream(token, url.pathname + url.search, request.method === "POST" ? "POST" : "GET");
      if (!r.headers.get("content-type")?.includes("application/json")) return refuse(503);
      return new Response(await r.text(), { status: r.status, headers: { ...PRIVATE_HEADERS, "Content-Type": "application/json" } });
    }
    await verifyLocally(token);
    const response = await local();
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(PRIVATE_HEADERS)) headers.set(k, v);
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    if (error instanceof AdminRefusal) return refuse(error.status);
    throw error;
  }
}
