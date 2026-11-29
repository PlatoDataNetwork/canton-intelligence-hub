import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleProjectSources } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/projects/$projectId/sources")({
  server: { handlers: { OPTIONS: preflight, GET: handleProjectSources } },
});