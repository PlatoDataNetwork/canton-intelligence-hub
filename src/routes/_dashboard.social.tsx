import { createFileRoute } from "@tanstack/react-router";
const title = "Social Pulse — Canton Signals";
const description = "Explore Canton company social channels and filtered X account timelines from the Project Registry directories.";
export const Route = createFileRoute("/_dashboard/social")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => null,
});
