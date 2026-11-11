/**
 * GET /api/web?q=<question> → related web and news results from You.com for the analyst's sources panel.
 *
 * `{configured: false}` when YOU_API_KEY is not set on the host; the panel explains that rather than
 * failing. This answers before the analysis does, on purpose: the design fills the sources panel while
 * "Analyzing your question…" is still on screen, so the reader has something to read immediately.
 */
import { createFileRoute } from "@tanstack/react-router";

import config from "@/dashboard.config";

const json = (body: unknown, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache },
  });

async function handle(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 300);
  if (q.length < 3) return json({ error: "Ask a question of at least three characters." }, 400);

  const { questionQuery, searchWeb, youConfigured } = await import("@/analyst/websearch");
  if (!youConfigured())
    return json({
      configured: false,
      query: null,
      results: [],
      detail:
        "YOU_API_KEY is not set, so live web results are unavailable. Set it on the host to turn this panel on.",
    });

  const query = questionQuery(q, config.company.name, config.company.ticker);
  try {
    const results = await searchWeb(fetch, query);
    // Short cache: the same question asked twice in a session should not spend the quota twice, but
    // these are news results and should not go stale on the page.
    return json({ configured: true, query, results }, 200, "public, max-age=300, s-maxage=900");
  } catch (e) {
    console.error("[web]", e);
    return json({
      configured: true,
      query,
      results: [],
      error: "The search provider is unavailable right now.",
    });
  }
}

export const Route = createFileRoute("/api/web")({
  server: { handlers: { GET: ({ request }) => handle(request) } },
});
