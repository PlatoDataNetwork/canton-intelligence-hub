import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/feed/")({
  beforeLoad: () => { throw redirect({ to: "/app/signal", statusCode: 302 }); },
});
