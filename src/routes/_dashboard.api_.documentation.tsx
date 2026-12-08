import { createFileRoute } from "@tanstack/react-router";
import { ApiDocsView } from "@/components/site/ApiGuide";
const TITLE = "API Documentation — Canton Signals";
const DESCRIPTION = "Step-by-step guide, endpoint reference and deployment guide for the Canton Signals Data API.";
export const Route = createFileRoute("/_dashboard/api_/documentation")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESCRIPTION }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" }], links: [{ rel: "canonical", href: "https://canton.w3ai.io/api/documentation" }] }),
  component: () => <div className="site intel-app-shell"><main><ApiDocsView page /></main></div>,
});
