import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleDatasetsMetadata } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/datasets/metadata")({
  server: { handlers: { OPTIONS: preflight, GET: handleDatasetsMetadata } },
});