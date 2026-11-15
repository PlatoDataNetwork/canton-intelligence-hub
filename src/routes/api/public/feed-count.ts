import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

/* Exact count of stored Signal Feed stories (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-count")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        const { count, error } = await db.from("feed_items").select("id", { count: "exact", head: true });
        if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        return Response.json({ total: count ?? 0 }, { headers: { "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
