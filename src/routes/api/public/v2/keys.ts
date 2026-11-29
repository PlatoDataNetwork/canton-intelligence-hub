import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleKeys } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/keys")({
  server: { handlers: { OPTIONS: preflight, POST: handleKeys } },
});