// A single auth implementation: standard reads consume quotas; exports validate revocation only.
import { apiError, apiJson, forwardIfExternal, readKey, sha256 } from "./core";
import { API_ERRORS } from "./errors";

type Ok = { ok: true; headers: Record<string, string> };
export async function authenticate(request: Request, consume = true): Promise<Ok | { ok: false; res: Response }> {
  const key = readKey(request);
  if (!key) return { ok: false, res: apiError(401, "missing_api_key") };
  if (!/^csk_[A-Za-z0-9_-]{20,64}$/.test(key)) return { ok: false, res: apiError(401, "invalid_api_key") };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const hash = await sha256(key);
  if (!consume) {
    const { data, error } = await supabaseAdmin.from("api_keys").select("id").eq("key_hash", hash).is("revoked_at", null).maybeSingle();
    if (error) return { ok: false, res: apiError(503, "unavailable") };
    return data ? { ok: true, headers: {} } : { ok: false, res: apiError(401, "invalid_api_key") };
  }
  const { data, error } = await supabaseAdmin.rpc("api_consume", { _key_hash: hash });
  if (error) return { ok: false, res: apiError(503, "unavailable") };
  const r = (data as { allowed: boolean; reason: string; minute_remaining: number; day_remaining: number }[] | null)?.[0];
  if (!r || r.reason === "invalid_key") return { ok: false, res: apiError(401, "invalid_api_key") };
  const headers = { "X-RateLimit-Remaining-Minute": String(r.minute_remaining), "X-RateLimit-Remaining-Day": String(r.day_remaining) };
  const code = r.reason === "rate_limited_day" ? "rate_limited_day" : "rate_limited_minute";
  if (!r.allowed) return { ok: false, res: apiError(429, code, API_ERRORS[code], { ...headers, "Retry-After": code === "rate_limited_day" ? "3600" : "60" }) };
  return { ok: true, headers };
}
export const guard = (request: Request) => authenticate(request);

/** Authentication precedes validation on every keyed read. */
export function protectedGet<P>(fn: (a: { request: Request; params: P; url: URL }) => unknown | Response) {
  return async ({ request, params }: { request: Request; params: P }) => {
    const fwd = await forwardIfExternal(request);
    if (fwd) return fwd;
    const g = await guard(request);
    if (!g.ok) return g.res;
    const out = await fn({ request, params, url: new URL(request.url) });
    if (out instanceof Response) {
      for (const [name, value] of Object.entries(g.headers)) out.headers.set(name, value);
      return out;
    }
    return apiJson(request, out, g.headers);
  };
}
