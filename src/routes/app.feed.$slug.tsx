import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/feed/$slug")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/app/signal/$slug", params: { slug: params.slug }, statusCode: 302 }); },
});
