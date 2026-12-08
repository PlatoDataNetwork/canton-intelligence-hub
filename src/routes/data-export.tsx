import { createFileRoute } from "@tanstack/react-router";
import { DataExports } from "@/components/site/DataExports";
const TITLE = "Data Exports — Canton Signals";
const DESCRIPTION = "Export Canton Signals network datasets as Markdown, JSON Feed or RSS with a free API key and unlimited export requests for now.";
export const Route = createFileRoute("/data-export")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESCRIPTION }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: DataExports,
});