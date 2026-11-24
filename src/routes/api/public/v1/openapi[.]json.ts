import { createFileRoute } from "@tanstack/react-router";
import { CORS } from "@/lib/public-api/core";
import { OPENAPI } from "@/lib/public-api/openapi";

export const Route = createFileRoute("/api/public/v1/openapi.json")({
  server: { handlers: { GET: async () => Response.json(OPENAPI, { headers: { ...CORS, "Cache-Control": "public, max-age=300" } }) } },
});
