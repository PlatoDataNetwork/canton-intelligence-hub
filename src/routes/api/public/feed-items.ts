import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";
import { githubPool } from "@/research/github-policy";
import { apiError, apiJson } from "@/lib/public-api/core";
import { parseFeedPage, feedPage, feedCacheKey, FEED_CACHE_CONTROL } from "@/lib/public-api/feed-page";
import { isPublishedSignal } from "@/lib/feed-publication";

const feedCache = new Map<string, { body: string; at: number }>();

/* Public read of the synced Canton Signal Feed (public news metadata only). */
export const Route = createFileRoute("/api/public/feed-items")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = parseFeedPage(new URL(request.url));
        if (!parsed.success) return apiError(400, "bad_request", "limit must be 1–100 and page must be a positive integer.");
        const opts = parsed.data;
        const all = opts.all === "1";
        const updates = opts.updates === "1";
        const countOnly = opts.count === "1";
        const cacheKey = feedCacheKey(opts);
        const headers = { "Cache-Control": FEED_CACHE_CONTROL };
        const respond = (body: string) => apiJson(request, JSON.parse(body), headers);
        const cached = feedCache.get(cacheKey);
        const ttl = 30_000;
        const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
        const edgeKey = new Request(`https://feed-cache.internal/${encodeURIComponent(cacheKey)}`);
        if (!(cached && Date.now() - cached.at < ttl) && edge) {
          const hit = await edge.match(edgeKey).catch(() => undefined);
          if (hit) { const body = await hit.text(); feedCache.set(cacheKey, { body, at: Date.now() }); return respond(body); }
        }
        if (cached && Date.now() - cached.at < ttl) return respond(cached.body);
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
        } else if (!all) {
          const start = (opts.page - 1) * opts.limit;
          pages.push(await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta")
            .order("published_at", { ascending: false, nullsFirst: false }).order("id").range(start, start + opts.limit));
        } else {
        // Explicit all=1 compatibility for archive consumers only. Do not let a busy GitHub catch-up crowd older Canton/RSS signals out of a fixed 5,000-row window.
        for (let offset = 0; ; offset += 6000) {
          const batch = await Promise.all(Array.from({ length: 6 }, (_, i) => page(offset + i * 1000)));
          pages.push(...batch);
          if (batch.some((result) => result.error || !result.data || result.data.length < 1000)) break;
        }
        }
        const error = pages.find((p) => p.error)?.error;
        const data = [...new Map(pages.flatMap((p) => p.data ?? []).map((item) => [item.id, item])).values()];
        if (error) return apiError(502, "upstream_error", "Feed is unavailable right now.");
        // Only stories that already have a stored rewrite are shown.
        const urls = data.filter((d) => d.source_type !== "github").map((d) => d.url).filter(Boolean);
        const ok = new Set<string>();
        const batches = [];
        for (let i = 0; i < urls.length; i += 200) batches.push(urls.slice(i, i + 200));
        const rewritten = await githubPool(batches, async (_urls) => db.rpc('feed_rewritten_urls', { _urls }));
        if (rewritten.some((result) => result.error)) return apiError(502, "upstream_error", "Feed is unavailable right now.");
        for (const { data: rows } of rewritten) {
          for (const r of (rows ?? []) as unknown as (string | { feed_rewritten_urls: string })[]) ok.add(typeof r === "string" ? r : r.feed_rewritten_urls);
        }
        // Neither archive mode nor official RSS bypasses completed-article publication.
        const items = data.filter((d) => isPublishedSignal(d, ok));

        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];
        const pageResult = all || updates ? { items, page: null, limit: null, next_page: null, unpaginated: true } : feedPage(data, opts.limit, opts.page, d => isPublishedSignal(d, ok));
        const body = JSON.stringify(countOnly ? { count: items.length, scope: all ? "archive" : "page" } : { ...pageResult, githubProjects });
        if (feedCache.size >= 100) { const first = feedCache.keys().next().value; if (first) feedCache.delete(first); }
        feedCache.set(cacheKey, { body, at: Date.now() });
        if (edge) await edge.put(edgeKey, new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=30" } })).catch(() => {});
        return respond(body);
      },
    },
  },
});
