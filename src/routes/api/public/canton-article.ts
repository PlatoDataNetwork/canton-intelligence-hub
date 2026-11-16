import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* On-demand public article retrieval. Same-origin verification keeps this
   app-only despite the public route prefix; only public article text is returned. */

const bodySchema = z.object({
  url: z.string().url().max(1500).refine((value) => new URL(value).protocol === "https:", "Only HTTPS article URLs are supported."),
});

const PARTNER_ORIGINS = ["https://canton.w3ai.io"];
function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") || "";
  return PARTNER_ORIGINS.includes(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

function sameOrigin(request: Request) {
  const host = new URL(request.url).host;
  const from = request.headers.get("origin") || request.headers.get("referer") || "";
  if (!from) return false;
  try {
    const f = new URL(from);
    return f.host === host || PARTNER_ORIGINS.includes(f.origin);
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/public/canton-article")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: corsHeaders(request) }),
      POST: async ({ request }) => {
        const res = await handle(request);
        for (const [k, v] of Object.entries(corsHeaders(request))) res.headers.set(k, v);
        return res;
      },
    },
  },
});

async function handle(request: Request): Promise<Response> {
        if (!sameOrigin(request)) {
          return Response.json({ error: "This endpoint only serves requests from the site itself." }, { status: 403 });
        }
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "A valid HTTPS article URL is required." }, { status: 400 });

        const url = parsed.data.url;
        // External hosts (canton.w3ai.io) lack the privileged key: forward server-side to the main deployment.
        if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
          try {
            const r = await fetch("https://canton-ecosystem-compass.lovable.app/api/public/canton-article", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://canton.w3ai.io" }, body: JSON.stringify({ url }) });
            return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "private, max-age=900" } });
          } catch {
            return Response.json({ error: "The full article could not be retrieved. The source link and snippet remain available." }, { status: 502 });
          }
        }
        // Only scrape stories that are already in the Canton feed; arbitrary URLs are refused.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: known } = await supabaseAdmin.from("feed_items").select("id").eq("url", url).limit(1);
        // Official registry news (always on canton.network) is listed in the feed without a stored row.
        const official = (() => { try { return new URL(url).hostname === "www.canton.network"; } catch { return false; } })();
        if (!official && (!known || known.length === 0)) {
          return Response.json({ error: "Only stories listed in the Canton feed can be retrieved." }, { status: 404 });
        }
        const { getCachedArticle, rewriteAndStore } = await import("@/research/rewrite.server");
        try {
          const cached = await getCachedArticle(url);
          if (cached) return Response.json({ article: cached, cached: true }, { headers: { "Cache-Control": "private, max-age=900" } });
        } catch (e) { console.error("feed_articles read failed", e); }

        try {
          const article = await rewriteAndStore(request, url);
          return Response.json({ article }, { headers: { "Cache-Control": "private, max-age=900" } });
        } catch (error) {
          // The background job may have saved this story meanwhile.
          const saved = await getCachedArticle(url).catch(() => null);
          if (saved) return Response.json({ article: saved, cached: true });
          const { ArticleScrapeError } = await import("@/research/article.server");
          if (error instanceof ArticleScrapeError) return Response.json({ error: error.message }, { status: error.status });
          console.error(`Article scrape failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "The full article could not be retrieved. The source link and snippet remain available." }, { status: 502 });
        }
}
