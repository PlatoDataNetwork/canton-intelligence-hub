import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleChanges } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/changes")({
  server: { handlers: { OPTIONS: preflight, GET: handleChanges } },
});