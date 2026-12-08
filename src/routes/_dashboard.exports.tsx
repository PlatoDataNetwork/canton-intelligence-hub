import { createFileRoute, redirect } from "@tanstack/react-router";

// Data Exports was merged into the single API page.
export const Route = createFileRoute("/_dashboard/exports")({
  beforeLoad: () => { throw redirect({ to: "/api", statusCode: 301 }); },
});
