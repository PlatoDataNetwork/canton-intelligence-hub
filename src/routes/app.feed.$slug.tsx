import { createFileRoute, redirect } from "@tanstack/react-router";

/** Old dashboard story links now live on the public site at /feed/<slug>. */
export const Route = createFileRoute("/app/feed/$slug")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/feed/$slug", params: { slug: params.slug }, statusCode: 301 }); },
});
