import { createFileRoute } from "@tanstack/react-router";

/* Public read of the @CantonSignals X record. Light by default (account, status, daily series and the
   newest 200 posts); `?before=<post id>&limit=` pages older stored posts; `?refresh=1` asks for a
   refresh (at most every 5 minutes, enforced server-side). Never returns tokens or internal errors.
   After answering, a bounded run is started in the background; the run itself decides whether it is due. */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const unavailable = () => Response.json({ error: "X Data is unavailable right now." }, { status: 503, headers: { ...CORS, "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/public/x-data")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const before = url.searchParams.get("before");
        const limitRaw = Number(url.searchParams.get("limit") ?? 500);
        const refresh = url.searchParams.get("refresh") === "1";
        if (before !== null && !/^\d{1,25}$/.test(before)) return Response.json({ error: "before must be a post id." }, { status: 400, headers: CORS });
        if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 1000) return Response.json({ error: "limit must be 1–1000." }, { status: 400, headers: CORS });
        try {
          const m = await import("@/xdata/x-history.server");
          const { runInBackground } = await import("@/lib/server/background");
          if (before !== null) {
            const page = await m.readXPosts(before, limitRaw);
            return Response.json(page, { headers: { ...CORS, "Cache-Control": "public, max-age=120" } });
          }
          if (refresh) {
            return Response.json(await m.refreshXView(), { headers: { ...CORS, "Cache-Control": "no-store" } });
          }
          const view = await m.readXView();
          await runInBackground(() => m.runXStep({ budgetMs: 20_000 }), { detach: true });
          return Response.json(view, { headers: { ...CORS, "Cache-Control": "public, max-age=60" } });
        } catch (e) {
          console.error("x-data read failed", e instanceof Error ? e.message : "unknown");
          return unavailable();
        }
      },
    },
  },
});
