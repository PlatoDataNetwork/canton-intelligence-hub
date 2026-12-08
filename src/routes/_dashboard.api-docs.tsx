import { createFileRoute, redirect } from "@tanstack/react-router";

// API Docs now lives at /api; old links keep working with a permanent redirect.
export const Route = createFileRoute("/_dashboard/api-docs")({
  beforeLoad: ({ location }) => {
    throw redirect({
      href: "/api" + location.searchStr + (location.hash ? "#" + location.hash : ""),
      statusCode: 301,
    });
  },
});
