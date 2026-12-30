import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { dashboardHref, isRemovedPage } from "@/lib/dashboard-path";
export const Route = createFileRoute("/app/$")({
  beforeLoad: ({ params, location }) => {
    if (isRemovedPage(params._splat ?? "")) throw notFound();
    throw redirect({ href: dashboardHref(params._splat ?? "") + location.searchStr + (location.hash ? "#" + location.hash : ""), statusCode: 301 });
  },
});
