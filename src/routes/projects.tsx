import { createFileRoute, Outlet } from "@tanstack/react-router";

// Parent layout for /projects: the list lives in projects.index.tsx, the detail in projects.$slug.tsx.
export const Route = createFileRoute("/projects")({
  component: () => <Outlet />,
});
