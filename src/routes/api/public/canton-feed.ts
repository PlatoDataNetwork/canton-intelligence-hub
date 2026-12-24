import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* Public by prefix, so the caller is verified here: same-origin only.
   The browser sends public registry descriptors; no private data is returned. */

const bodySchema = z.object({
  cursor: z.number().int().min(0).max(1_000_000).default(0),
  projects: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        name: z.string().min(1).max(200),
        website: z.string().max(500).default(""),
      }),
    )
    .min(1)
    .max(450),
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

export const Route = createFileRoute("/api/public/canton-feed")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => new Response(null, { status: 204, headers: corsHeaders(request) }),
      POST: async ({ request }) => {
        const cors = corsHeaders(request);
        if (!sameOrigin(request)) {
          return Response.json({ error: "This endpoint only serves requests from the site itself." }, { status: 403, headers: cors });
        }
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "The feed request was incomplete." }, { status: 400, headers: cors });

        try {
          const { scanCantonFeed } = await import("@/research/feed.server");
          const result = await scanCantonFeed(parsed.data.projects, parsed.data.cursor);
          if (!result.items.length && result.meta.failed === result.meta.scannedProjects.length + 1) {
            return Response.json({ error: "Live news search is unavailable right now. Registry signals are still shown." }, { status: 502, headers: cors });
          }
          try {
            const { hashId } = await import("@/research/feed-sync.server");
            const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
            const rows = result.items.map((i) => ({ id: hashId(i.url.split("#")[0]!.split("?")[0]!.replace(/\/$/, "").toLowerCase()), url: i.url, title: i.title, description: i.description, host: i.host, source_type: i.kind === "news" ? "news" : "web", project_ids: i.projectIds, published_at: Date.parse(i.age) ? new Date(i.age).toISOString() : null, meta: { favicon: i.favicon } }));
            // Same rule as the scheduled scan: never overwrite a stored story (it may carry our headline).
            if (rows.length) await db.from("feed_items").upsert(rows as never, { onConflict: "id", ignoreDuplicates: true });
          } catch (e) { console.error(`Feed save failed: ${e instanceof Error ? e.message : e}`); }
          return Response.json(result, { headers: { "Cache-Control": "no-store", ...cors } });
        } catch (error) {
          console.error(`Canton feed failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "Live news search could not be reached. Registry stories are still shown." }, { status: 502, headers: cors });
        }
      },
    },
  },
});
