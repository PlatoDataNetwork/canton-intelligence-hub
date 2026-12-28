import { createFileRoute } from "@tanstack/react-router";

/* Authenticated server-to-server reader for the externally hosted live domain.
   The shared proxy secret is never sent to browsers or included in the page. */
export const Route = createFileRoute("/api/public/botric-proxy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { validProxyToken } = await import("@/agent/proxy.server");
        if (!validProxyToken(request.headers.get("X-AI-Proxy-Secret"), process.env["AI_PROXY_SECRET"]))
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        try {
          const { readAnalytics } = await import("@/seo/botric-snapshot.server");
          const data = await readAnalytics();
          return Response.json(data, { headers: { "Cache-Control": "no-store" } });
        } catch (error) {
          console.error("Botric proxy failed", error);
          return Response.json({ error: "Analytics data is temporarily unavailable" }, { status: 502 });
        }
      },
    },
  },
});
