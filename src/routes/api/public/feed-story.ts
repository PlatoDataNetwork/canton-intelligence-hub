import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { feedSlug } from "@/lib/feed-slug";
import { hasArticleBody } from "@/lib/feed-publication";

/* One Signal Feed story by slug, with its stored article, so the page opens with the full text in one request. */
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
        // Narrow by the slug's words in order first, then fall back to scanning every row.
        const words = slug.split("-").filter((w) => w && w !== "and").slice(0, 8);
        const { data: hits } = await db.from("feed_items").select("id,title").ilike("title", "%" + words.join("%") + "%").limit(50);
        id = hits?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
        for (let offset = 0; !id; offset += 1000) {
          const { data, error } = await db.from("feed_items").select("id,title").order("id").range(offset, offset + 999);
          if (error) return Response.json({ error: "Signal unavailable" }, { status: 502, headers: cors });
          id = data?.find((row) => feedSlug(row.title || "") === slug)?.id ?? null;
          if (!data || data.length < 1000) break;
        }
        if (!id) return Response.json({ item: null }, { status: 404, headers: cors });
        const { data: item } = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").eq("id", id).maybeSingle();
        if (!item) return Response.json({ item: null }, { status: 404, headers: cors });
        let article: (Record<string, unknown> & { markdown: string }) | null = null;
        if (item.source_type !== "github") {
          const { data, error } = await db.rpc("get_feed_article", { _url: item.url });
          if (error) return Response.json({ error: "Signal unavailable" }, { status: 502, headers: cors });
          if (!hasArticleBody(data)) return Response.json({ item: null }, { status: 404, headers: cors });
          article = data;
        }
        return Response.json({ item, article }, { headers: { ...cors, "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
      },
    },
  },
});
