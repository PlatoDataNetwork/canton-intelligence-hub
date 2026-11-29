import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleProjectDetail } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/projects/$projectId/")({
  server: { handlers: { OPTIONS: preflight, GET: handleProjectDetail } },
});