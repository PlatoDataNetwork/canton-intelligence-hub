import { createFileRoute } from "@tanstack/react-router";
import { DataExports } from "@/components/site/DataExports";
const TITLE = "Data Exports — Terminal — Canton Signals";
const DESCRIPTION = "Select Canton ecosystem datasets in the Terminal and generate source-attributed Markdown, JSON Feed and RSS files with API-key access.";
export const Route = createFileRoute("/_dashboard/exports")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESCRIPTION }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <DataExports app />,
});
