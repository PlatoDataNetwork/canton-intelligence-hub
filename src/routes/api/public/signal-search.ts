import { createFileRoute } from "@tanstack/react-router";

/* Published Signal Feed stories from this site's own database: by words (?q=) or on Canton governance (?topic=governance). No outside service is called. */
export const Route = createFileRoute("/api/public/signal-search")({
  server: { handlers: { GET: async ({ request }) => {
    const p = new URL(request.url).searchParams, topic = p.get("topic"), q = (p.get("q") ?? "").slice(0, 200);
    const { searchSignals, searchWords, governanceSignals } = await import("@/apps/oracle/signal-search.server");
    const words = searchWords(q);
    if (topic ? topic !== "governance" : !words.length) return Response.json({ error: "Send q with at least one word, or topic=governance." }, { status: 400 });
    try {
      const items = topic ? await governanceSignals() : await searchSignals(words);
      return Response.json({ items, readAt: new Date().toISOString() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300" } });
    } catch (e) {
      console.error("Signal search failed", e instanceof Error ? e.message : "database error");
      return Response.json({ error: "The Signal Feed is not answering right now." }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  } } },
});
