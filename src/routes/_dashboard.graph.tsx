import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_dashboard/graph")({
  beforeLoad: ({ location }) => { throw redirect({ href: "/mindmap" + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 }); },
});
