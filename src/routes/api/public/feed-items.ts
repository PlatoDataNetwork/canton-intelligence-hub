import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";
import { githubPool } from "@/research/github-policy";
import { isPublishedSignal } from "@/lib/feed-publication";

const feedCache = new Map<string, { body: string; at: number }>();

/* Public read of the synced Canton Signal Feed (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-items")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const all = new URL(request.url).searchParams.get("all") === "1";
        const updates = new URL(request.url).searchParams.get("updates") === "1";
        const cacheKey = updates ? "updates" : String(all);
        const countOnly = new URL(request.url).searchParams.get("count") === "1";
        const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=30", "Access-Control-Allow-Origin": "*" };
        const cached = feedCache.get(cacheKey);
        // Full archive scans are the heaviest database work; every visitor shares one copy for 2 minutes.
        const ttl = updates ? 30_000 : 120_000;
        const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
        const edgeKey = new Request(`https://feed-cache.internal/${cacheKey}`);
        if (!(cached && Date.now() - cached.at < ttl) && edge && !updates) {
          const hit = await edge.match(edgeKey).catch(() => undefined);
          if (hit) { const body = await hit.text(); feedCache.set(cacheKey, { body, at: Date.now() }); return countOnly ? Response.json({ count: (JSON.parse(body) as { items: unknown[] }).items.length }, { headers }) : new Response(body, { headers }); }
        }
        if (cached && Date.now() - cached.at < ttl) return countOnly
          ? Response.json({ count: (JSON.parse(cached.body) as { items: unknown[] }).items.length }, { headers })
          : new Response(cached.body, { headers });
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h, signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) }); } },
        });
        const page = (a: number) => db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(a, a + 999);
        const pages = [];
        if (updates) {
          // Briefings have their own lane: a GitHub catch-up or full archive scan
          // must never keep a completed quarter-hour drop off the first screen.
          const cols = "id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta";
          pages.push(...await Promise.all([
            db.from("feed_items").select(cols).eq("source_type", "muse").order("published_at", { ascending: false, nullsFirst: false }).limit(1000),
            db.from("feed_items").select(cols).order("published_at", { ascending: false, nullsFirst: false }).limit(500),
          ]));
        } else {
        // Do not let a busy GitHub catch-up crowd older Canton/RSS signals out of a fixed 5,000-row window.
        for (let offset = 0; ; offset += 6000) {
          const batch = await Promise.all(Array.from({ length: 6 }, (_, i) => page(offset + i * 1000)));
          pages.push(...batch);
          if (batch.some((result) => result.error || !result.data || result.data.length < 1000)) break;
        }
        }
        const error = pages.find((p) => p.error)?.error;
        const data = [...new Map(pages.flatMap((p) => p.data ?? []).map((item) => [item.id, item])).values()];
        if (error) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        // Only stories that already have a stored rewrite are shown.
        const urls = data.filter((d) => d.source_type !== "github").map((d) => d.url).filter(Boolean);
        const ok = new Set<string>();
        const batches = [];
        for (let i = 0; i < urls.length; i += 200) batches.push(urls.slice(i, i + 200));
        const rewritten = await githubPool(batches, async (_urls) => db.rpc('feed_rewritten_urls', { _urls }));
        if (rewritten.some((result) => result.error)) return Response.json({ error: "Feed is unavailable right now." }, { status: 502 });
        for (const { data: rows } of rewritten) {
          for (const r of (rows ?? []) as unknown as (string | { feed_rewritten_urls: string })[]) ok.add(typeof r === "string" ? r : r.feed_rewritten_urls);
        }
        // Neither archive mode nor official RSS bypasses completed-article publication.
        const items = data.filter((d) => isPublishedSignal(d, ok));
        if (countOnly) return Response.json({ count: items.length }, { headers });
        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];
        const body = JSON.stringify({ items, githubProjects });
        feedCache.set(cacheKey, { body, at: Date.now() });
        if (edge && !updates) await edge.put(edgeKey, new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=120" } })).catch(() => {});
        return new Response(body, { headers });
      },
    },
  },
});
