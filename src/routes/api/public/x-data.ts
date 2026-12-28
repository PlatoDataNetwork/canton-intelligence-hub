import { createFileRoute } from "@tanstack/react-router";

/* The full @CantonSignals X record, for administrators only (Authorization header; see src/admin/admin.server.ts).
   Light by default (account, status, daily series and the newest 200 posts); `?before=<post id>&limit=` pages
   older stored posts; `?refresh=1` asks for a refresh (at most every 5 minutes, enforced server-side). Never
   returns tokens or internal errors. After answering, a bounded run is started in the background; the run
   itself decides whether it is due. The public part Social needs is /api/public/x-social. */
export const Route = createFileRoute("/api/public/x-data")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { adminRoute } = await import("@/admin/admin.server");
        return adminRoute(request, async () => {
          const url = new URL(request.url);
          const before = url.searchParams.get("before");
          const limitRaw = Number(url.searchParams.get("limit") ?? 500);
          if (before !== null && !/^\d{1,25}$/.test(before)) return Response.json({ error: "before must be a post id." }, { status: 400 });
          if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 1000) return Response.json({ error: "limit must be 1–1000." }, { status: 400 });
          try {
            const m = await import("@/xdata/x-history.server");
            if (before !== null) return Response.json(await m.readXPosts(before, limitRaw));
            if (url.searchParams.get("refresh") === "1") return Response.json(await m.refreshXView());
            const view = await m.readXView();
            await m.kickXStep();
            return Response.json(view);
          } catch (e) {
            console.error("x-data read failed", e instanceof Error ? e.message : "unknown");
            return Response.json({ error: "X Data is unavailable right now." }, { status: 503 });
          }
        });
      },
    },
  },
});
