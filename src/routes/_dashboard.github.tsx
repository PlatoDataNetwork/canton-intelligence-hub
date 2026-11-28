import { createFileRoute } from "@tanstack/react-router";
const title = "Github — Canton Signals";
const description = "Canton ecosystem github, evidence and intelligence inside the Canton Signals dashboard.";
export const Route = createFileRoute("/_dashboard/github")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => null,
});
