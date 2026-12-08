import { createFileRoute } from "@tanstack/react-router";
import { DataExports } from "@/components/site/DataExports";
const TITLE = "Data Exports — Canton Signals";
const DESCRIPTION = "Generate a free API key and export Canton Signals datasets as Markdown, JSON Feed or RSS, right inside the Terminal.";
export const Route = createFileRoute("/_dashboard/data-export")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESCRIPTION }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <DataExports app />,
});
