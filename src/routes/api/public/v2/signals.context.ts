import { createFileRoute } from "@tanstack/react-router";
import { apiError, preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import sources from "@/research/feed-sources.json";

const REGISTRY_ORIGINS = ["https://canton.w3ai.io", "https://canton-signals.lovable.app"];

// Registry names/relationships and GitHub coverage used by the /signals feed interface.
export const Route = createFileRoute("/api/public/v2/signals/context")({
  server: {
    handlers: {
      OPTIONS: preflight,
      GET: protectedGet(async ({ request }) => {
        try {
          // A server function cannot always read its own deployment's static files (Vercel answers a
          // function's request to its own address with an error), so fall back to the public copies.
          const origins = [...new Set([new URL(request.url).origin, ...REGISTRY_ORIGINS])];
          let registry: unknown = null;
          for (const origin of origins) {
            try {
              const response = await fetch(new URL("/canton/data/registry.json", origin), {
                headers: { Accept: "application/json" },
                signal: AbortSignal.timeout(8000),
              });
              if (response.ok) { registry = await response.json(); break; }
            } catch { /* try the next copy */ }
          }
          if (!registry) return apiError(502, "upstream_error", "Registry context is unavailable right now.");
          const githubProjects = [...new Set((sources as { github: { projectIds: string[] }[] }).github.flatMap((group) => group.projectIds))];
          return { data: { registry, githubProjects } };
        } catch {
          return apiError(502, "upstream_error", "Signals context is unavailable right now.");
        }
      }),
    },
  },
});
