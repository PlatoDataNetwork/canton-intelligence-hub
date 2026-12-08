import { createFileRoute, redirect } from "@tanstack/react-router";

// Terminal Data Exports now lives at /data-export.
export const Route = createFileRoute("/_dashboard/exports")({
  beforeLoad: () => { throw redirect({ to: "/data-export", statusCode: 301 }); },
});
