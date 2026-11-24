import { createFileRoute, redirect } from "@tanstack/react-router";

/* Old signal address: signals now live under /feed/<slug>. */
export const Route = createFileRoute("/intelligence_/$slug")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/feed/$slug", params: { slug: params.slug }, statusCode: 301 }); },
});
