import { createFileRoute } from "@tanstack/react-router";

// The base address itself has no data: send people to the docs and give API clients a small index.
export const Route = createFileRoute("/api/public/v1/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if ((request.headers.get("accept") ?? "").includes("text/html")) return new Response(null, { status: 302, headers: { Location: "/api?v=v1" } });
        return Response.json({
          name: "Canton Open Intelligence API",
          docs: "https://canton.w3ai.io/api",
          versions: { v2: "/api/public/v2/openapi.json", v1: "/api/public/v1/openapi.json" },
          auth: "Send your key in x-api-key or Authorization: Bearer.",
        }, { headers: { "Cache-Control": "public, max-age=300" } });
      },
    },
  },
});
