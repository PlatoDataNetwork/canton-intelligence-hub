import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import sources from "@/research/feed-sources.json";
import { githubPool } from "@/research/github-policy";
import { CORS, HOME, apiError, apiJson } from "@/lib/public-api/core";
import { parseFeedPage, feedPage, feedCacheKey, FEED_CACHE_CONTROL } from "@/lib/public-api/feed-page";
import { isPublishedSignal } from "@/lib/feed-publication";
import { runInBackground } from "@/lib/server/background";

/** How long the edge keeps one copy of the full archive before reading the database again. */
const ARCHIVE_EDGE_SECONDS = 300;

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
        const compactArchive = opts.compact === "1" && !countOnly;
        const cacheKey = feedCacheKey(opts);
        const headers = { "Cache-Control": FEED_CACHE_CONTROL };
        const respond = (body: string) => apiJson(request, JSON.parse(body), headers);
        const edge = (globalThis as { caches?: { default?: Cache } }).caches?.default;
        const edgeKey = new Request(`https://feed-cache.internal/${encodeURIComponent(cacheKey)}`);
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
        const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((g) => g.projectIds))];

        if (all) {
          const hit = await edge?.match(edgeKey).catch(() => undefined);
          if (hit) return new Response(hit.body, { status: 200, headers: { ...CORS, ...headers, "Content-Type": "application/json; charset=utf-8" } });

          // The whole archive takes longer to read than the public database role allows, so hosts without
          // the privileged key take it from the main host, which also keeps a cached copy.
          const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
          if (!serviceKey) {
            const main = await fetch(`${HOME}/api/public/feed-items${new URL(request.url).search}`, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(50000)]) }).catch(() => null);
            if (main?.ok) return new Response(main.body, { status: 200, headers: { ...CORS, ...headers, "Content-Type": "application/json; charset=utf-8" } });
          }
          const readKey = serviceKey || key;

          // One database JSON result replaces dozens of offset pages and rewrite lookups.
          // Stream it to the browser instead of retaining the whole archive in Worker memory.
          const upstreamHeaders = new Headers({ "Content-Type": "application/json", apikey: readKey });
          if (!readKey.startsWith("sb_")) upstreamHeaders.set("Authorization", `Bearer ${readKey}`);
          let upstream: Response;
          try {
            upstream = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/${compactArchive ? "feed_archive_compact" : "feed_archive"}`, {
              method: "POST",
              headers: upstreamHeaders,
              body: JSON.stringify(compactArchive ? { _github_projects: githubProjects } : { _github_projects: githubProjects, _count_only: countOnly }),
              signal: AbortSignal.any([request.signal, AbortSignal.timeout(50000)]),
            });
          } catch {
            return apiError(502, "upstream_error", "Feed is unavailable right now.");
          }
          if (!upstream.ok) return apiError(502, "upstream_error", "Feed is unavailable right now.");
          const response = new Response(upstream.body, {
            status: 200,
            headers: { ...CORS, ...headers, "Content-Type": "application/json; charset=utf-8" },
          });
          // The whole archive is tens of megabytes per read. Its edge copy is kept for five minutes (visitors' own
          // cache headers are unchanged); new stories still reach the page through the 30-second `updates=1` read.
          if (edge) {
            const copy = response.clone();
            await runInBackground(() => edge.put(edgeKey, new Response(copy.body, { status: 200, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${ARCHIVE_EDGE_SECONDS}` } })));
          }
          return response;
        }

        const hit = await edge?.match(edgeKey).catch(() => undefined);
        if (hit) return respond(await hit.text());
        const db = createClient(url, key, {
          auth: { persistSession: false },
          global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h, signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) }); } },
        });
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
          const start = (opts.page - 1) * opts.limit;
          pages.push(await db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta")
            .order("published_at", { ascending: false, nullsFirst: false }).order("id").range(start, start + opts.limit));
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
        const pageResult = updates ? { items, page: null, limit: null, next_page: null, unpaginated: true } : feedPage(data, opts.limit, opts.page, d => isPublishedSignal(d, ok));
        const body = JSON.stringify(countOnly ? { count: items.length, scope: "page" } : { ...pageResult, githubProjects });
        if (edge) await edge.put(edgeKey, new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=30" } })).catch(() => {});
        return respond(body);
      },
    },
  },
});
