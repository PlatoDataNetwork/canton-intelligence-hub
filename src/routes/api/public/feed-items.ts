import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";

/* Public read of the synced Canton Signal Feed (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-items")({
  server: {
    handlers: {
      GET: async () => {
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        // The Data API returns at most 1000 rows per request, so page through the whole table.
        const data: Record<string, unknown>[] = [];
        let error: unknown = null;
        for (let from = 0; from < 10000; from += 1000) {
          const page = await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 999);
          if (page.error) { error = page.error; break; }
          data.push(...(page.data ?? []));
          if ((page.data ?? []).length < 1000) break;
        }
        if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];
        return Response.json({ items: data, githubProjects }, { headers: { "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
