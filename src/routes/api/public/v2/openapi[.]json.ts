import { createFileRoute } from "@tanstack/react-router";
import { CORS } from "@/lib/public-api/core";
import { OPENAPI_V2 } from "@/lib/public-api/openapi";

export const Route = createFileRoute("/api/public/v2/openapi.json")({
  server: { handlers: { GET: async () => Response.json(OPENAPI_V2, { headers: { ...CORS, "Cache-Control": "public, max-age=300" } }) } },
});