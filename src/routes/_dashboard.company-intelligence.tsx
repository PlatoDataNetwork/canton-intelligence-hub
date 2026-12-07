import { createFileRoute } from "@tanstack/react-router";
import { CompanyIntelligencePage } from "@/company-analytics/CompanyIntelligencePage";

const TITLE = "IPX Data — Canton Signals";
const DESCRIPTION = "Company network attribution, acquisition and on-site activity across the Canton Project Registry.";

export const Route = createFileRoute("/_dashboard/company-intelligence")({
  head: () => ({
    meta: [
      { title: TITLE }, { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/company-intelligence" }],
  }),
  component: CompanyIntelligencePage,
});
