import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import config from "@/dashboard.config";

// Older links used /intelligence; the dashboard switches views with #intelligence. Only dashboards that
// list "intelligence" in config.aliases answer this path (SNES); everywhere else it is a 404.
export const Route = createFileRoute("/intelligence")({
  beforeLoad: () => {
    if (!config.aliases?.includes("intelligence")) throw notFound();
    throw redirect({ to: "/", hash: "intelligence" });
  },
});
