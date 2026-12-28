import { createFileRoute } from "@tanstack/react-router";

/* Everything /admin/analytics loads, for administrators only. The externally hosted live domain has no backend
   credentials and asks this address with the administrator's own token (src/admin/admin.server.ts).
   GET answers the saved Analytics bundle, `?part=audit` the imported Web Audit, `?part=health` the live-site check;
   POST asks for a refresh, at most one per cooldown window. */
export const Route = createFileRoute("/api/public/botric-proxy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { adminRoute } = await import("@/admin/admin.server");
        return adminRoute(request, async () => {
          const part = new URL(request.url).searchParams.get("part");
          try {
            const m = await import("@/seo/admin-analytics.server");
            return Response.json(part === "audit" ? m.webAudit() : part === "health" ? await m.liveHealth() : await m.analyticsBundle());
          } catch (error) {
            console.error("Analytics read failed", error instanceof Error ? error.message : "unknown");
            return Response.json({ error: "Analytics data is temporarily unavailable" }, { status: 502 });
          }
        });
      },
      POST: async ({ request }) => {
        const { adminRoute } = await import("@/admin/admin.server");
        return adminRoute(request, async () => {
          const { refreshNow } = await import("@/seo/admin-analytics.server");
          return Response.json(await refreshNow());
        });
      },
    },
  },
});
