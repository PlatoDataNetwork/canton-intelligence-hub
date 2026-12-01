import { createFileRoute, redirect } from "@tanstack/react-router";

/* The public signal archive opens in the Terminal feed at /signals.
   Individual signals keep their public /feed/<slug> addresses. */
export const Route = createFileRoute("/feed")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: "/signals" + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
