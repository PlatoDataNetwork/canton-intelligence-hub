import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { Overview } from "@/components/redesign/Overview";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Canton Open Intelligence" },
      { name: "description", content: "Live research dashboard for every project in the Canton Network ecosystem." },
      { property: "og:title", content: "Dashboard — Canton Open Intelligence" },
      { property: "og:description", content: "Live research dashboard for every project in the Canton Network ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.png?v=3" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.png?v=3" },
    ],
  }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: Overview,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the dashboard."}</p></main>,
});
