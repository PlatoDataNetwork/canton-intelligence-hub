import { createFileRoute } from "@tanstack/react-router";
import { leaveAdmin } from "@/lib/admin-redirects";

export const Route = createFileRoute("/admin/analytics")({
  beforeLoad: ({ location }) => {
    throw leaveAdmin("/analytics", location.searchStr);
  },
});
