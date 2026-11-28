import { createFileRoute } from "@tanstack/react-router";
const title = "Explorer — Canton Signals";
const description = "Canton ecosystem explorer, evidence and intelligence inside the Canton Signals dashboard.";
export const Route = createFileRoute("/_dashboard/explorer")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => null,
});
