import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/agent-proxy")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { validProxyToken } = await import("@/agent/proxy.server");
        if (!validProxyToken(request.headers.get("X-AI-Proxy-Secret"), process.env["AI_PROXY_SECRET"]))
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        // Reuse the normal fixed Canton Agent handler, its validation, pace and compliance logging.
        const { handleAgent } = await import("@/agent/endpoint.server");
        return handleAgent(request);
      },
    },
  },
});