import { createFileRoute, redirect } from "@tanstack/react-router";

// Rewards now lives inside the dashboard; keep old links working.
export const Route = createFileRoute("/rewards/")({
  beforeLoad: () => { throw redirect({ to: "/app/rewards", statusCode: 301 }); },
});
