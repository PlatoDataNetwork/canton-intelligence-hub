import { createFileRoute, redirect } from "@tanstack/react-router";

// The section was renamed from Spotlight to Showcase; keep old shared links working.
export const Route = createFileRoute("/_dashboard/spotlight/")({
  beforeLoad: () => { throw redirect({ to: "/showcase", statusCode: 301 }); },
  component: () => null,
});
