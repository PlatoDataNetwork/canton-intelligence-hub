import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { apiError, CORS, forwardIfExternal, newApiKey, preflight, sha256 } from "@/lib/public-api/core";

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  label: z.string().trim().max(80).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});
const PER_IP_PER_DAY = 3;
const ACTIVE_PER_EMAIL = 2;

// Self-serve key issuance. The raw key is returned once and only its hash is stored.
export const Route = createFileRoute("/api/public/v1/keys")({
  server: {
    handlers: {
      OPTIONS: preflight,
      POST: async ({ request }) => {
        const fwd = await forwardIfExternal(request);
        if (fwd) return fwd;
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return apiError(400, "bad_request", "Send a valid email address.");
        const { email, label } = parsed.data;
        const ip = request.headers.get("x-client-ip") ?? request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        const ipHash = await sha256("ip:" + ip);
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const dayAgo = new Date(Date.now() - 86400000).toISOString();
        const [{ count: ipCount }, { count: active }] = await Promise.all([
          db.from("api_key_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", dayAgo),
          db.from("api_keys").select("id", { count: "exact", head: true }).eq("email", email).is("revoked_at", null),
        ]);
        if ((ipCount ?? 0) >= PER_IP_PER_DAY) return apiError(429, "too_many_keys", "Too many keys requested from this network today. Try again tomorrow.");
        if ((active ?? 0) >= ACTIVE_PER_EMAIL) return apiError(409, "key_limit", "This email already has the maximum number of active keys. Keep using your existing key, or contact Infiniiti@w3ai.io to rotate it.");
        const key = newApiKey();
        const { error } = await db.from("api_keys").insert({ email, label: label ?? null, key_hash: await sha256(key), key_prefix: key.slice(0, 10) });
        if (error) return apiError(500, "server_error", "Could not create a key right now.");
        await db.from("api_key_requests").insert({ ip_hash: ipHash, email });
        return Response.json(
          { api_key: key, per_minute: 60, per_day: 5000, note: "Store this key now — it is shown only once and never expires unless revoked." },
          { status: 201, headers: { ...CORS, "Cache-Control": "no-store" } },
        );
      },
    },
  },
});
