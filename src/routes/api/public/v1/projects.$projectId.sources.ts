import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { findProject, projectSources } from "@/lib/public-api/data";

export const Route = createFileRoute("/api/public/v1/projects/$projectId/sources")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet<{ projectId: string }>(({ params }) => {
        const p = findProject(params.projectId);
        if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
        return ({ project_id: p.id, data: projectSources(p) });
      }),
    },
  },
});
