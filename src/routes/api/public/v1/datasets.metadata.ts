import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { protectedGet } from "@/lib/public-api/guard";
import { datasetMetadata } from "@/lib/public-api/data";

export const Route = createFileRoute("/api/public/v1/datasets/metadata")({
  server: { handlers: { OPTIONS: preflight, GET: protectedGet(() => datasetMetadata("1.0.0")) } },
});
