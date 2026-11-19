import { createFileRoute, redirect } from "@tanstack/react-router";

// Old address kept so shared links still work.
export const Route = createFileRoute("/app/cip-index")({
  beforeLoad: () => { throw redirect({ to: "/app/cipx-index", replace: true }); },
});
