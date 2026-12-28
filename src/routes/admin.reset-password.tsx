import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/admin/reset-password")({
  beforeLoad: () => {
    throw redirect({ href: "/", statusCode: 307 });
  },
});
