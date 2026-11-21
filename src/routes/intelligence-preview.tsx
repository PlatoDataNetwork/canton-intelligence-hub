import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve shared preview links without keeping a second page or design.
export const Route = createFileRoute("/intelligence-preview")({
  beforeLoad: () => { throw redirect({ to: "/intelligence", statusCode: 301 }); },
});
