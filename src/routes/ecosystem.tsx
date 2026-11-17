import { createFileRoute, redirect } from "@tanstack/react-router";

// The Ecosystem page was merged into About. Keep the old address working.
export const Route = createFileRoute("/ecosystem")({
  beforeLoad: () => {
    throw redirect({ to: "/about" });
  },
});
