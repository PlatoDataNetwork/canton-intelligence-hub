import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/agent")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleAgent } = await import("@/agent/endpoint.server");
    return handleAgent(request);
  } } },
});
