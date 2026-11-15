import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { SpotlightIndex, spotlightQuery } from "@/components/redesign/Content";

const T = "Canton Spotlight — Canton Open Intelligence";
const D = "Every Canton ecosystem company, profiled.";
export const Route = createFileRoute("/app/spotlight/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(spotlightQuery), context.queryClient.ensureQueryData(snapshotQuery)]),
  component: SpotlightIndex,
  errorComponent: ({ error }) => <main className="rd"><h1>Canton Spotlight</h1><p className="rd-empty">{error instanceof Error ? error.message : "Could not load spotlights."}</p></main>,
});
