import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleSignalDownload } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/signals/download/$format")({
  server: { handlers: { OPTIONS: preflight, GET: handleSignalDownload } },
});