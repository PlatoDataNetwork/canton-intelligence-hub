import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { MethodPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/method")({
  head: () => ({ meta: [{ title: "Methodology — Canton Open Intelligence" }, { name: "description", content: "How Canton registry records are merged, attributed, scored and staged." }, { property: "og:title", content: "Methodology — Canton Open Intelligence" }, { property: "og:description", content: "How Canton registry records are merged, attributed, scored and staged." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: MethodPage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
