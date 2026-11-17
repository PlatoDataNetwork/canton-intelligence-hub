import { createFileRoute, redirect } from "@tanstack/react-router";

/* Old story address: stories now live under /intelligence/<slug>. */
export const Route = createFileRoute("/feed_/$slug")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/intelligence/$slug", params: { slug: params.slug }, statusCode: 301 }); },
});
