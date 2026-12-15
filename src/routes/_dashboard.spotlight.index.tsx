import { createFileRoute, redirect } from "@tanstack/react-router";

// Showcase (formerly Spotlight) is archived; old links go to the Registry with a temporary redirect.
export const Route = createFileRoute("/_dashboard/spotlight/")({
  beforeLoad: () => { throw redirect({ to: "/registry", statusCode: 302 }); },
  component: () => null,
});
