import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { CommunityPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/community")({
  head: () => ({ meta: [{ title: "Community — Canton Open Intelligence" }, { name: "description", content: "Canton Forum statistics and published community channels across the ecosystem." }, { property: "og:title", content: "Community — Canton Open Intelligence" }, { property: "og:description", content: "Canton Forum statistics and published community channels across the ecosystem." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: CommunityPage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
