import { createFileRoute } from "@tanstack/react-router";

/* Public, read-only Canton Index (CIX) built from public market prices. */
export const Route = createFileRoute("/api/public/canton-index")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const h = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=4, stale-while-revalidate=30" };
        try {
          const url = new URL(request.url);
          const { cantonIndex } = await import("@/research/canton-index.server");
          return Response.json(await cantonIndex(url.origin, url.searchParams.has("fresh")), { headers: h });
        } catch (e) {
          console.error(`Canton Index failed: ${e instanceof Error ? e.message : e}`);
          return Response.json({ error: "Market prices could not be loaded. Try again in a minute." }, { status: 502, headers: h });
        }
      },
    },
  },
});
