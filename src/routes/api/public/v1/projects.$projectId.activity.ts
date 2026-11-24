import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { findProject, projectActivity, PERIODS, type Period } from "@/lib/public-api/data";

export const Route = createFileRoute("/api/public/v1/projects/$projectId/activity")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet<{ projectId: string }>(({ params, url }) => {
        const p = findProject(params.projectId);
        if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
        const period = (url.searchParams.get("period") ?? "30d") as Period;
        if (!(period in PERIODS)) return apiError(400, "bad_period", "period must be one of 7d, 30d, 90d, 365d.");
        return { data: projectActivity(p, period) };
      }),
    },
  },
});
