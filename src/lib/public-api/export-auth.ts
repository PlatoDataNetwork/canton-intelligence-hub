import { apiError, readKey, sha256 } from "./core";

/** Unlimited export access still checks key revocation on every request. */
export async function exportAccess(request: Request): Promise<Response | null> {
  const key = readKey(request);
  if (!key) return apiError(401, "missing_api_key", "Send a Canton Signals key in x-api-key or Authorization: Bearer.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("api_keys").select("id").eq("key_hash", await sha256(key)).is("revoked_at", null).maybeSingle();
  if (error) return apiError(503, "unavailable", "API key verification is temporarily unavailable.");
  if (!data) return apiError(401, "invalid_api_key", "This key is unknown or revoked.");
  return null;
}