import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleProjectRepos } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/projects/$projectId/repos")({
  server: { handlers: { OPTIONS: preflight, GET: handleProjectRepos } },
});