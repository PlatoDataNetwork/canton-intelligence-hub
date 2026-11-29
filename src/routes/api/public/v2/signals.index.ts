import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleSignals } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/signals/")({
  server: { handlers: { OPTIONS: preflight, GET: handleSignals } },
});
