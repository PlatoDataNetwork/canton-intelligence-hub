import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import config from "@/dashboard.config";
import snapshot from "@/dashboard.data.json";

// Older links used /pr/<campaign> (SNES shipped a "Copy link to this release" button that made them).
// Only dashboards that list "pr" in config.aliases answer this path. It runs on the server, so the
// response has a real status: a 307 to /#pr-<campaign> (the dashboard opens that campaign) for a known
// campaign, and a true 404 for a disabled alias or an unknown campaign. Never a soft 404.
export const Route = createFileRoute("/pr/$campaign")({
  beforeLoad: ({ params }) => {
    if (!config.aliases?.includes("pr")) throw notFound();
    const known = (snapshot as { campaigns?: { id: string }[] }).campaigns?.some(
      (c) => c.id === params.campaign,
    );
    if (!known) throw notFound();
    throw redirect({ to: "/", hash: `pr-${params.campaign}` });
  },
});
