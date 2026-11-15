import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { DivergencePage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/divergence")({
  head: () => ({ meta: [{ title: "Divergence Monitor — Canton Open Intelligence" }, { name: "description", content: "Where Canton project announcements and public engineering activity diverge." }, { property: "og:title", content: "Divergence Monitor — Canton Open Intelligence" }, { property: "og:description", content: "Where Canton project announcements and public engineering activity diverge." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: DivergencePage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
