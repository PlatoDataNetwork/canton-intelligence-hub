import { createFileRoute } from "@tanstack/react-router";
import { findFeedStory } from "@/lib/server/feed-story.server";

/* One Signal Feed story by slug, with its stored article, so the page opens with the full text in one request. */
export const Route = createFileRoute("/api/public/feed-story")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const slug = (new URL(request.url).searchParams.get("slug") || "").slice(0, 120);
        const cors = { "Access-Control-Allow-Origin": "*" };
        if (!slug) return Response.json({ item: null }, { status: 400, headers: cors });
        const r = await findFeedStory(slug);
        if (r.status === "error") return Response.json({ error: "Signal unavailable" }, { status: 502, headers: cors });
        if (r.status === "missing") return Response.json({ item: null }, { status: 404, headers: cors });
        const { item, article } = r;
        return Response.json({ item, article }, { headers: { ...cors, "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
      },
    },
  },
});
