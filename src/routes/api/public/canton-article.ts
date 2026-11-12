import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

/* On-demand public article retrieval. Same-origin verification keeps this
   app-only despite the public route prefix; only public article text is returned. */

const bodySchema = z.object({
  url: z.string().url().max(1500).refine((value) => new URL(value).protocol === "https:", "Only HTTPS article URLs are supported."),
});

function sameOrigin(request: Request) {
  const host = new URL(request.url).host;
  const from = request.headers.get("origin") || request.headers.get("referer") || "";
  if (!from) return false;
  try {
    return new URL(from).host === host;
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/public/canton-article")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) {
          return Response.json({ error: "This endpoint only serves requests from the site itself." }, { status: 403 });
        }
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "A valid HTTPS article URL is required." }, { status: 400 });

        const url = parsed.data.url;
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
      },
    },
  },
});
