import { createFileRoute, redirect } from "@tanstack/react-router";
import { SeoPage } from "@/seo/SeoPage";
import { analyticsMovedTab, analyticsSearchSchema } from "@/seo/analytics-tabs";

const T = "Canton Signals. Open Source Intelligence. Network Analytics.";
const D = "Canton Signals. Open Source Intelligence. Network Analytics.";
const URL = "https://canton.w3ai.io/analytics";
export const Route = createFileRoute("/_dashboard/analytics")({
  validateSearch: analyticsSearchSchema,
  beforeLoad: ({ search }) => {
    const moved = analyticsMovedTab(search.tab);
    if (moved) throw redirect({ ...moved, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: T },
      { name: "description", content: D },
      { property: "og:title", content: T },
      { property: "og:description", content: D },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: T },
      { name: "twitter:description", content: D },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: SeoPage,
});
