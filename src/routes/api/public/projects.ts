import { createFileRoute } from "@tanstack/react-router";

import { CORS, publicDb } from "@/lib/server/public-db";

// Project registry with repo and signal counts. ?slug=<id> returns one project with its repositories,
// recent signals and related research; otherwise a paginated list with q/category filters.
export const Route = createFileRoute("/api/public/projects")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const slug = url.searchParams.get("slug")?.trim();
        const db = publicDb();

        if (slug) {
          const { data: p, error } = await db.from("projects").select("*").eq("slug", slug).maybeSingle();
          if (error) return Response.json({ error: "Projects are unavailable right now." }, { status: 502 });
          if (!p) return Response.json({ error: "No such project." }, { status: 404 });
          const [{ data: repos }, { data: sigs }, { data: papers }] = await Promise.all([
            db.from("repositories").select("*").eq("project_id", p.project_id).order("stars", { ascending: false }),
            db
              .from("signals")
              .select("signal_id,title,signal_type,heat_score,published_at,url")
              .eq("project_id", p.project_id)
              .order("published_at", { ascending: false, nullsFirst: false })
              .limit(10),
            db
              .from("whitepapers")
              .select("paper_id,title,file_url,abstract,published_at")
              .eq("project_id", p.project_id)
              .limit(10),
          ]);
          return Response.json(
            { project: p, repositories: repos ?? [], signals: sigs ?? [], whitepapers: papers ?? [] },
            { headers: { ...CORS, "Cache-Control": "public, max-age=60" } },
          );
        }

        const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
        const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 48));
        const q = url.searchParams.get("q")?.trim().slice(0, 120);
        const category = url.searchParams.get("category")?.trim().slice(0, 80);
        let query = db
          .from("projects")
          .select(
            "project_id,slug,name,description,category,status,website_url,github_org,twitter_handle,repositories(count),signals(count)",
            { count: "exact" },
          )
          .order("name")
          .range((page - 1) * limit, page * limit - 1);
        // Strip PostgREST filter syntax so the search text can't add predicates.
        const safeQ = q?.replace(/[^\p{L}\p{N}\s\-'.&]/gu, " ").replace(/\s+/g, " ").trim();
        if (safeQ) query = query.or(`name.ilike."%${safeQ}%",description.ilike."%${safeQ}%"`);
        if (category) query = query.eq("category", category);

        const { data, error, count } = await query;
        if (error) return Response.json({ error: "Projects are unavailable right now." }, { status: 502 });
        return Response.json(
          { projects: data ?? [], page, limit, total: count ?? 0 },
          { headers: { ...CORS, "Cache-Control": "public, max-age=60" } },
        );
      },
    },
  },
});
