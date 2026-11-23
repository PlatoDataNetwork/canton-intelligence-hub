import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";
import { githubPool } from "@/research/github-policy";

const feedCache = new Map<boolean, { body: string; at: number }>();

/* Public read of the synced Canton Signal Feed (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-items")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const all = new URL(request.url).searchParams.get("all") === "1";
        const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" };
        const cached = feedCache.get(all);
        if (cached && Date.now() - cached.at < 30_000) return new Response(cached.body, { headers });
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
        });
        if (new URL(request.url).searchParams.get("count") === "1") {
          const { count, error } = await db.from("feed_items").select("id", { count: "exact", head: true });
          if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
          return Response.json({ count: count ?? 0 }, { headers: { ...headers, "Cache-Control": "public, max-age=300" } });
        }
        const page = (a: number) => db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(a, a + 999);
        const pages = [];
        // Do not let a busy GitHub catch-up crowd older Canton/RSS signals out of a fixed 5,000-row window.
        for (let offset = 0; ; offset += 6000) {
          const batch = await Promise.all(Array.from({ length: 6 }, (_, i) => page(offset + i * 1000)));
          pages.push(...batch);
          if (batch.some((result) => result.error || !result.data || result.data.length < 1000)) break;
        }
        const error = pages.find((p) => p.error)?.error;
        const data = pages.flatMap((p) => p.data ?? []);
        if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        // Only stories that already have a stored rewrite are shown.
        const urls = all ? [] : data.filter((d) => d.source_type !== "github" && (d.meta as { feed?: string } | null)?.feed !== "rss").map((d) => d.url).filter(Boolean);
        const ok = new Set<string>();
        const batches = [];
        for (let i = 0; i < urls.length; i += 200) batches.push(urls.slice(i, i + 200));
        const rewritten = await githubPool(batches, async (_urls) => db.rpc('feed_rewritten_urls', { _urls }));
        for (const { data: rows } of rewritten) {
          for (const r of (rows ?? []) as unknown as (string | { feed_rewritten_urls: string })[]) ok.add(typeof r === "string" ? r : r.feed_rewritten_urls);
        }
        // GitHub signals never get rewrites, and official Canton/CantonNews RSS posts must appear the day they
        // publish (the signal page rewrites them on open), so both are always listed.
        const official = (d: { meta: unknown }) => (d.meta as { feed?: string } | null)?.feed === "rss";
        const items = (data ?? []).filter((d) => all || d.source_type === "github" || official(d) || ok.has(d.url));
        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];
        const body = JSON.stringify({ items, githubProjects });
        feedCache.set(all, { body, at: Date.now() });
        return new Response(body, { headers });
      },
    },
  },
});
