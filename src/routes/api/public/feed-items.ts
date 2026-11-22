import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";

/* Public read of the synced Canton Signal Feed (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-items")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const all = new URL(request.url).searchParams.get("all") === "1";
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        const page = (a: number) => db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(a, a + 999);
        const pages = await Promise.all([0, 1000, 2000, 3000, 4000].map(page));
        const error = pages.find((p) => p.error)?.error;
        const data = pages.flatMap((p) => p.data ?? []);
        if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        // Only stories that already have a stored rewrite are shown.
        const urls = (data ?? []).map((d) => d.url).filter(Boolean);
        const ok = new Set<string>();
        const batches = [];
        for (let i = 0; i < urls.length; i += 200) batches.push(urls.slice(i, i + 200));
        const rewritten = await Promise.all(batches.map(_urls => db.rpc('feed_rewritten_urls', { _urls })));
        for (const { data: rows } of rewritten) {
          for (const r of (rows ?? []) as unknown as (string | { feed_rewritten_urls: string })[]) ok.add(typeof r === "string" ? r : r.feed_rewritten_urls);
        }
        // GitHub signals never get rewrites, and official Canton/CantonNews RSS posts must appear the day they
        // publish (the signal page rewrites them on open), so both are always listed.
        const official = (d: { meta: unknown }) => (d.meta as { feed?: string } | null)?.feed === "rss";
        const items = (data ?? []).filter((d) => all || d.source_type === "github" || official(d) || ok.has(d.url));
        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];
        return Response.json({ items, githubProjects }, { headers: { "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" } });
      },
    },
  },
});
