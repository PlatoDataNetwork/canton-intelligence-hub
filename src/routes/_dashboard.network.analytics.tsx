import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/network/analytics")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: "/analytics" + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
