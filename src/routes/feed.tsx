import { createFileRoute, redirect } from "@tanstack/react-router";

/* The public signal archive now opens in the Terminal feed at /app/feed.
   Individual signals keep their public /feed/<slug> addresses. */
export const Route = createFileRoute("/feed")({
  beforeLoad: () => { throw redirect({ to: "/app/feed", statusCode: 302 }); },
});
