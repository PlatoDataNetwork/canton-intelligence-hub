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
        // Only scrape stories that are already in the Canton feed; arbitrary URLs are refused.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: known } = await supabaseAdmin.from("feed_items").select("id,title,description,host,published_at,meta").eq("url", url).limit(1);
        // Official registry news (always on canton.network) is listed in the feed without a stored row.
        const official = (() => { try { return new URL(url).hostname === "www.canton.network"; } catch { return false; } })();
        if (!official && (!known || known.length === 0)) {
          return Response.json({ error: "Only stories listed in the Canton feed can be retrieved." }, { status: 404 });
        }
        const { getCachedArticle } = await import("@/research/rewrite.server");
        try {
          const cached = await getCachedArticle(url);
          if (cached) return Response.json({ article: cached, cached: true }, { headers: { "Cache-Control": "private, max-age=900" } });
        } catch (e) { console.error("feed_articles read failed", e); }

        // Official RSS posts listed before their rewrite exists: serve the publisher's own feed summary
        // (stored at sync time, nothing fetched live) so the signal page works the day it is published.
        const row = known?.[0] as { title?: string; description?: string; host?: string; published_at?: string; meta?: { feed?: string } } | undefined;
        if (row?.meta?.feed === "rss" && row.description) {
          return Response.json({ article: { title: row.title ?? "", description: row.description, language: "en", sourceUrl: url, statusCode: 200, publishedTime: row.published_at ?? "", modifiedTime: "", author: row.host ?? "", markdown: `${row.description}\n\n[Read the full post at ${row.host ?? "the publisher"}](${url})`, truncated: true, rewritten: false } }, { headers: { "Cache-Control": "private, max-age=300" } });
        }
        // Only stored rewrites are served; nothing is fetched or rewritten live.
        return Response.json({ error: "This story is not available." }, { status: 404 });
}
