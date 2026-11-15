import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { countStories } from "@/lib/feed-total";

/* Exact Signal Feed story total: saved stories plus official registry news, de-duplicated the same way the feed is. */
export const Route = createFileRoute("/api/public/feed-count")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        const stories: { url: string; title: string }[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await db.from("feed_items").select("url,title").range(from, from + 999);
          if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
          stories.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        const reg = await fetch(new URL("/canton/data/registry.json", request.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null) as { news?: { url: string; title: string }[] } | null;
        if (!reg) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        const count = countStories([...(reg.news ?? []), ...stories]);
        return Response.json({ total: count ?? 0 }, { headers: { "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
