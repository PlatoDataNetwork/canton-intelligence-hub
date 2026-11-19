import { createFileRoute, redirect } from "@tanstack/react-router";

/* Intelligence opens inside the dashboard; this old public address forwards there. */
export const Route = createFileRoute("/intelligence")({
  beforeLoad: () => { throw redirect({ to: "/app/intelligence", statusCode: 301 }); },
});
