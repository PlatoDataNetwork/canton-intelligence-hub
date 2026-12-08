import { createFileRoute, redirect } from "@tanstack/react-router";

// Data Export now lives on the single API page.
export const Route = createFileRoute("/data-export")({
  beforeLoad: () => { throw redirect({ to: "/api", statusCode: 301 }); },
});
