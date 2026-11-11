import { createFileRoute } from "@tanstack/react-router";

import { Dashboard } from "@/dash/Dashboard";
import type { Data } from "@/dash/types";
import config from "@/dashboard.config";
import content from "@/dashboard.content";
import snapshot from "@/dashboard.data.json";

export const Route = createFileRoute("/")({
  // The dashboard reads today's date, the viewer's saved colour and view from the browser.
  ssr: false,
  head: () => ({
    meta: [
      { title: config.title },
      { name: "description", content: config.description },
      { property: "og:title", content: config.title },
      { property: "og:description", content: config.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <Dashboard config={config} content={content} snapshot={snapshot as unknown as Data} />
  ),
});
