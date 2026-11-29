import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleExport } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/export/$format")({
  server: { handlers: { OPTIONS: preflight, GET: handleExport("2.0") } },
});