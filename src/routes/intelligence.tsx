import { createFileRoute, redirect } from "@tanstack/react-router";

/* Old address: the signal archive now lives at /feed. */
export const Route = createFileRoute("/intelligence")({
  beforeLoad: () => { throw redirect({ to: "/feed", statusCode: 301 }); },
});
