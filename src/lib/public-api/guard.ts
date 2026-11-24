// Verifies an API key and counts the request against its per-minute and per-day quota.
import { apiError, apiJson, forwardIfExternal, readKey, sha256 } from "./core";

type Ok = { ok: true; headers: Record<string, string> };
export async function guard(request: Request): Promise<Ok | { ok: false; res: Response }> {
  const key = readKey(request);
  if (!key) return { ok: false, res: apiError(401, "missing_api_key", "Send your key in the x-api-key header. Get one free at https://canton.w3ai.io/api-docs#get-key") };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("api_consume", { _key_hash: await sha256(key) });
  if (error) return { ok: false, res: apiError(503, "unavailable", "Key check is temporarily unavailable.") };
  const r = (data as { allowed: boolean; reason: string; minute_remaining: number; day_remaining: number }[])[0];
  if (!r || r.reason === "invalid_key") return { ok: false, res: apiError(401, "invalid_api_key", "This key is unknown or revoked.") };
  const headers = { "X-RateLimit-Remaining-Minute": String(r.minute_remaining), "X-RateLimit-Remaining-Day": String(r.day_remaining) };
  if (!r.allowed) return { ok: false, res: apiError(429, r.reason, "Rate limit reached. Slow down and retry.", { ...headers, "Retry-After": r.reason === "rate_limited_day" ? "3600" : "60" }) };
  return { ok: true, headers };
}

/** Wraps a GET handler: key check, then JSON with ETag + quota headers. */
export function protectedGet<P>(fn: (a: { request: Request; params: P; url: URL }) => unknown | Response) {
  return async ({ request, params }: { request: Request; params: P }) => {
    const fwd = await forwardIfExternal(request);
    if (fwd) return fwd;
    const g = await guard(request);
    if (!g.ok) return g.res;
    const out = await fn({ request, params, url: new URL(request.url) });
    if (out instanceof Response) return out;
    return apiJson(request, out, g.headers);
  };
}
