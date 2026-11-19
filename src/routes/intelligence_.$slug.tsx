import { createFileRoute, redirect } from "@tanstack/react-router";

/* Old story address: stories now open inside the dashboard at /app/intelligence/<slug>. */
export const Route = createFileRoute("/intelligence_/$slug")({
  beforeLoad: ({ params }) => { throw redirect({ to: "/app/intelligence/$slug", params: { slug: params.slug }, statusCode: 301 }); },
});
