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
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin;
        try {
          const { data: cached } = await db.from("feed_articles").select("article").eq("url", url).maybeSingle();
          if (cached?.article) return Response.json({ article: cached.article, cached: true }, { headers: { "Cache-Control": "private, max-age=900" } });
        } catch (e) { console.error("feed_articles read failed", e); }

        try {
          const { scrapeArticle } = await import("@/research/article.server");
          const source = await scrapeArticle(parsed.data.url);
          const apiKey = process.env["LOVABLE_API_KEY"];
          if (!apiKey) return Response.json({ error: "Article rewriting is not configured." }, { status: 503 });
          const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("@/research/responses");
          const { result } = createResponsesCall(
            request,
            { baseURL: LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
            [{ role: "user", content: `Source title: ${source.title}\nSource URL: ${source.sourceUrl}\n\nSource article:\n${source.markdown.slice(0, 60_000)}` }],
            "You are an editor at Canton Open Intelligence. Rewrite the source article as an original news story in your own words: " +
              "do not copy sentences, keep every fact, figure, name and date accurate, add nothing that is not in the source. " +
              "Use a neutral, professional tone, a short lede paragraph, then 3-6 sections with '## ' headings, and short bullet lists where useful. " +
              "Drop navigation, ads, cookie text, author bios and image captions. Do not repeat the headline. Return markdown only.",
          );
          const markdown = (await result.text).trim();
          if (!markdown) return Response.json({ error: "The article could not be rewritten." }, { status: 502 });
          const article = { ...source, markdown, truncated: false, rewritten: true };
          const { error: saveError } = await db.from("feed_articles").upsert({ url, article });
          if (saveError) console.error("feed_articles save failed", saveError.message);
          return Response.json({ article }, { headers: { "Cache-Control": "private, max-age=900" } });
        } catch (error) {
          const { ArticleScrapeError } = await import("@/research/article.server");
          if (error instanceof ArticleScrapeError) return Response.json({ error: error.message }, { status: error.status });
          console.error(`Article scrape failed: ${error instanceof Error ? error.message : error}`);
          return Response.json({ error: "The full article could not be retrieved. The source link and snippet remain available." }, { status: 502 });
        }
      },
    },
  },
});
