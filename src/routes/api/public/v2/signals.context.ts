import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import sources from "@/research/feed-sources.json";

// Registry names/relationships and GitHub coverage used by the /signals feed interface.
export const Route = createFileRoute("/api/public/v2/signals/context")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(async ({ request }) => {
        try {
          const response = await fetch(new URL("/canton/data/registry.json", request.url), {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(8000),
          });
          if (!response.ok) return apiError(502, "upstream_error", "Registry context is unavailable right now.");
          const registry = await response.json();
          const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((group) => group.projectIds))];
          return { data: { registry, githubProjects } };
        } catch {
          return apiError(502, "upstream_error", "Signals context is unavailable right now.");
        }
      }),
    },
  },
});
