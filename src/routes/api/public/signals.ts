import { createFileRoute } from "@tanstack/react-router";

import { CORS, publicDb } from "@/lib/server/public-db";

// Paginated signals feed. Filters: project (registry slug), signal_type, from/to (ISO dates), page, limit.
export const Route = createFileRoute("/api/public/signals")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 25));
        const type = url.searchParams.get("signal_type")?.trim();
        const project = url.searchParams.get("project")?.trim();
        const from = url.searchParams.get("from")?.trim();
        const to = url.searchParams.get("to")?.trim();

        const db = publicDb();
        let q = db
          .from("signals")
          .select(
            "signal_id,title,body,signal_type,heat_score,published_at,ingested_at,url,sources(name,base_url),projects(slug,name)",
            { count: "exact" },
          )
          .order("published_at", { ascending: false, nullsFirst: false })
          .range((page - 1) * limit, page * limit - 1);
        if (type) q = q.eq("signal_type", type);
        if (from) q = q.gte("published_at", from);
        if (to) q = q.lte("published_at", to);
        if (project) q = q.not("projects", "is", null).eq("projects.slug", project);

        const { data, error, count } = await q;
        if (error) return Response.json({ error: "Signals are unavailable right now." }, { status: 502 });
        return Response.json(
          { signals: data ?? [], page, limit, total: count ?? 0 },
          { headers: { ...CORS, "Cache-Control": "public, max-age=30" } },
        );
      },
    },
  },
});
