import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Publishable-key client for public read/write API routes (anon policies apply). Created per request: route
// modules are client-reachable, so env is read inside the function, never at module scope. The sb_ key is
// opaque, not a JWT, so the Authorization bearer is stripped and the key sent as apikey only.
export function publicDb(): SupabaseClient {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  return createClient(url as string, key as string, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if ((key as string).startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key as string);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const CORS = { "Access-Control-Allow-Origin": "*" };
