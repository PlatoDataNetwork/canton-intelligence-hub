import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/agent")({
  server: { handlers: { POST: async ({ request }) => {
    const { forwardAgent } = await import("@/agent/proxy.server");
    const forwarded = await forwardAgent(request);
    if (forwarded) return forwarded;
    const { handleAgent } = await import("@/agent/endpoint.server");
    return handleAgent(request);
  } } },
});
