import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { feedSlug } from "@/lib/feed-slug";

/* One recent Signal Feed story by slug (public metadata, only if a stored rewrite exists). */
export const Route = createFileRoute("/api/public/feed-story")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const slug = (new URL(request.url).searchParams.get("slug") || "").slice(0, 120);
        const cors = { "Access-Control-Allow-Origin": "*" };
        if (!slug) return Response.json({ item: null }, { status: 400, headers: cors });
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => { const headers = new Headers(init?.headers); if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization"); headers.set("apikey", key); return fetch(input, { ...init, headers }); } } });
        let id: string | null = null;
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await db.from("feed_items").select("id,title").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(offset, offset + 999);
          if (error) return Response.json({ error: "Signal unavailable" }, { status: 502, headers: cors });
          id = data?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
          if (id || !data || data.length < 1000) break;
        }
        if (!id) return Response.json({ item: null }, { status: 404, headers: cors });
        const { data: item } = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").eq("id", id).maybeSingle();
        if (!item) return Response.json({ item: null }, { status: 404, headers: cors });
        const { data: ok } = await db.rpc("feed_rewritten_urls", { _urls: [item.url] });
        const official = (item.meta as { feed?: string } | null)?.feed === "rss";
        if (item.source_type !== "github" && !official && (!ok || !(ok as unknown[]).length)) return Response.json({ item: null }, { status: 404, headers: cors });
        return Response.json({ item }, { headers: { ...cors, "Cache-Control": "public, max-age=60" } });
      },
    },
  },
});
