import { createFileRoute } from "@tanstack/react-router";

/* Read-only proxy for the Canton Explorer: forwards a small allow-list of public
   Lighthouse chain endpoints with the server-held key, and caches answers so the
   dashboard's live feed stays under the plan's rate limit. Public chain data only. */

const BASE = "https://lighthouse.cantonloop.com/api";
const ALLOW: Record<string, number> = { stats: 60, transactions: 10, transfers: 10, rounds: 30, validators: 300, search: 60, governance: 300, prices: 60, "stats/tx-history": 1800 };
const cache = new Map<string, { at: number; body: string; status: number }>();
const CORS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

export const Route = createFileRoute("/api/public/explorer")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const p = u.searchParams.get("p") || "";
        const ttl = ALLOW[p];
        if (!ttl) return Response.json({ error: "Unknown data set." }, { status: 400, headers: CORS });
        const qs = new URLSearchParams();
        for (const k of ["limit", "cursor", "q", "window"]) { const v = u.searchParams.get(k); if (v) qs.set(k, v.slice(0, 200)); }
        const key = p + "?" + qs.toString();
        const hit = cache.get(key);
        if (hit && Date.now() - hit.at < ttl * 1000) return new Response(hit.body, { status: hit.status, headers: { ...CORS, "Cache-Control": `public, max-age=${ttl}` } });
        const apiKey = process.env["LIGHTHOUSE_API_KEY"];
        if (!apiKey) return Response.json({ error: "Live network data is not connected yet." }, { status: 503, headers: CORS });
        try {
          const r = await fetch(`${BASE}/${p}?${qs}`, { headers: { Authorization: `Bearer ${apiKey}` } });
          const body = await r.text();
          if (r.ok) { cache.set(key, { at: Date.now(), body, status: 200 }); if (cache.size > 300) cache.delete(cache.keys().next().value!); }
          else if (hit) return new Response(hit.body, { status: 200, headers: { ...CORS, "X-Stale": "1" } });
          else return Response.json({ error: r.status === 429 ? "The network data service is busy. Retrying shortly." : "Network data is unavailable right now." }, { status: r.status === 429 ? 429 : 502, headers: CORS });
          return new Response(body, { status: 200, headers: { ...CORS, "Cache-Control": `public, max-age=${ttl}` } });
        } catch {
          if (hit) return new Response(hit.body, { status: 200, headers: { ...CORS, "X-Stale": "1" } });
          return Response.json({ error: "Network data could not be reached." }, { status: 502, headers: CORS });
        }
      },
    },
  },
});
