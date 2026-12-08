import { createFileRoute } from "@tanstack/react-router";
import { ApiDocs } from "@/components/site/ApiDocsPage";

const T = "API — Terminal — Canton Signals";
const D = "The Canton Open Intelligence API and MCP server inside the Terminal: get a free key and try every endpoint live.";
export const Route = createFileRoute("/_dashboard/data-export")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <ApiDocs app />,
});
