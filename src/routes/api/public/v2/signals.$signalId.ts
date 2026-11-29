import { createFileRoute } from "@tanstack/react-router";
import { preflight } from "@/lib/public-api/core";
import { handleSignalDetail } from "@/lib/public-api/handlers";

export const Route = createFileRoute("/api/public/v2/signals/$signalId")({
  server: { handlers: { OPTIONS: preflight, GET: handleSignalDetail } },
});
