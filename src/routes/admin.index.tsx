import { createFileRoute, Navigate } from "@tanstack/react-router";
import { ADMIN_PAGES } from "@/admin/pages";

/** Shown only once an administrator is signed in: opens the first page of the menu. */
export const Route = createFileRoute("/admin/")({
  component: () => <Navigate to={ADMIN_PAGES[0].to} replace />,
});
