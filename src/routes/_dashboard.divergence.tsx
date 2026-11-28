import { createFileRoute } from "@tanstack/react-router";
const title = "Divergence — Canton Signals";
const description = "Canton ecosystem divergence, evidence and intelligence inside the Canton Signals dashboard.";
export const Route = createFileRoute("/_dashboard/divergence")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => null,
});
