import { createFileRoute, redirect } from "@tanstack/react-router";

/* Old public signal pages moved to the Terminal: /feed/<slug> opens /signals/<slug> (same slug). */
export const Route = createFileRoute("/feed_/$slug")({
  beforeLoad: ({ params, location }) => {
    throw redirect({ href: "/signals/" + encodeURIComponent(params.slug) + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
