import { createFileRoute, redirect } from "@tanstack/react-router";

/* The old public archive moved to the Terminal: /feed opens /signals. */
export const Route = createFileRoute("/feed")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: "/signals" + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
