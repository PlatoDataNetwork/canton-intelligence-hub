import { createFileRoute } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";
import { loadRegistryData } from "@/components/dashboard/registry-data";
import { SocialPulsePage } from "@/social/SocialPulsePage";
import { socialSearchSchema } from "@/social/social-lanes";

const title = "Social Pulse — Canton Signals";
const description = "Every X account the Canton directories publish, as one directory: identify the account, track what it posts, and account for what we published. Filterable cards and list view, with live likes, reposts and impressions for the accounts we read from X.";
const URL = "https://canton.w3ai.io/social";
const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });

export const Route = createFileRoute("/_dashboard/social")({
  validateSearch: socialSearchSchema,
  head: () => ({
    meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  // The registry is a large client-side read, as on the Registry page.
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(regQuery),
  component: SocialPulsePage,
  errorComponent: ({ error }) => <main><h1>Social Pulse</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the social directory."}</p></main>,
});
