import { createFileRoute } from "@tanstack/react-router";
import { leaveAdmin } from "@/lib/admin-redirects";

export const Route = createFileRoute("/admin/x-data")({
  beforeLoad: ({ location }) => {
    throw leaveAdmin("/x-data", location.searchStr);
  },
});
