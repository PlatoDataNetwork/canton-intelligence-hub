import { createFileRoute, redirect } from "@tanstack/react-router";

// Old address kept so shared links still work.
export const Route = createFileRoute("/_dashboard/cip-index")({
  beforeLoad: () => { throw redirect({ to: "/cipx-index", replace: true }); },
});
