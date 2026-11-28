import { createFileRoute, redirect } from "@tanstack/react-router";
import { dashboardHref } from "@/lib/dashboard-path";
export const Route = createFileRoute("/app/$")({
  beforeLoad: ({ params, location }) => {
    throw redirect({ href: dashboardHref(params._splat ?? "") + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
