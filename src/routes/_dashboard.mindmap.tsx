import { createFileRoute } from "@tanstack/react-router";
const title = "MindMap — Canton Signals";
const description = "Filter Canton Registry companies by category, role and utility, and explore peers and sourced relationships across the ecosystem.";
export const Route = createFileRoute("/_dashboard/mindmap")({
  validateSearch: (s): { cat?: string; role?: string; util?: string; q?: string; kind?: string; focus?: string; scope?: string; membership?: string } => Object.fromEntries(["cat","role","util","q","kind","focus","scope","membership"].filter(k => typeof s[k] === "string").map(k => [k,s[k]])),
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => null,
});
