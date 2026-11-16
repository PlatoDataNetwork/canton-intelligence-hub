import { createFileRoute } from "@tanstack/react-router";

/* Read-only public export of feed data only (no user/account/credential tables).
   Uses the admin client strictly for fixed SELECTs on three allow-listed tables. */
const TABLES = {
  feed_items: { cols: "id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta", order: "fetched_at" },
  feed_articles: { cols: "url,article,created_at", order: "created_at" },
} as const;
const HEADERS = { "Cache-Control": "public, max-age=60", "Access-Control-Allow-Origin": "*" };

export const Route = createFileRoute("/api/public/export")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: { ...HEADERS, "Access-Control-Allow-Methods": "GET, OPTIONS" } }),
      GET: async ({ request }) => {
        // External hosts (e.g. canton.w3ai.io) have no privileged key: forward server-side to the Lovable deployment.
        if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
          try {
            const u = new URL(request.url);
            const r = await fetch(`https://canton-ecosystem-compass.lovable.app/api/public/export${u.search}`, { headers: { "User-Agent": "canton-export-proxy" } });
            return new Response(r.body, { status: r.status, headers: { ...HEADERS, "Content-Type": "application/json" } });
          } catch {
            return Response.json({ error: "Export is unavailable right now." }, { status: 502, headers: HEADERS });
          }
        }
        const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
        const q = new URL(request.url).searchParams;
        const table = q.get("table");
        const paged = async (name: keyof typeof TABLES, from: number, to: number) => {
          const r = name === "feed_articles"
            ? await db.from("feed_articles").select(TABLES.feed_articles.cols).eq("status", "ok").order("created_at", { ascending: true }).order("url").range(from, to)
            : await db.from("feed_items").select(TABLES.feed_items.cols).order("fetched_at", { ascending: true }).order("id").range(from, to);
          if (r.error) throw r.error;
          return (r.data ?? []) as unknown as Record<string, unknown>[];
        };
        const all = async (name: keyof typeof TABLES) => {
          const out: Record<string, unknown>[] = [];
          for (let f = 0; f < 50000; f += 1000) { const p = await paged(name, f, f + 999); out.push(...p); if (p.length < 1000) break; }
          return out;
        };
        try {
          if (table !== null) {
            if (!(table in TABLES)) return Response.json({ error: "table must be feed_items or feed_articles" }, { status: 400, headers: HEADERS });
            const offset = Math.max(0, Math.floor(Number(q.get("offset") ?? 0)) || 0);
            const limit = Math.min(1000, Math.max(1, Math.floor(Number(q.get("limit") ?? 200)) || 200));
            const rows = await paged(table as keyof typeof TABLES, offset, offset + limit - 1);
            return Response.json({ table, offset, limit, count: rows.length, next_offset: rows.length === limit ? offset + limit : null, rows }, { headers: HEADERS });
          }
          const [feed_items, feed_articles, state] = await Promise.all([
            all("feed_items"), all("feed_articles"),
            db.from("feed_sync_state").select("key,value,updated_at").eq("key", "main").maybeSingle(),
          ]);
          if (state.error) throw state.error;
          return Response.json({ feed_items, feed_articles, feed_sync_state: state.data }, { headers: HEADERS });
        } catch {
          return Response.json({ error: "Export is unavailable right now." }, { status: 502, headers: HEADERS });
        }
      },
    },
  },
});
