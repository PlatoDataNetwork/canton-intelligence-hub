import { createFileRoute, redirect } from "@tanstack/react-router";

// The section was renamed from Spotlight to Showcase; keep old shared links working.
export const Route = createFileRoute("/app/spotlight/")({
  beforeLoad: () => { throw redirect({ to: "/app/showcase", statusCode: 301 }); },
  component: () => null,
});
