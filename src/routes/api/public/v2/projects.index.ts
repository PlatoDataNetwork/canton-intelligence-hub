import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleProjects } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/projects/")({
  server: { handlers: { OPTIONS: preflight, GET: handleProjects } },
});