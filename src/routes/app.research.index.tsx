import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { ResearchIndex } from "@/components/redesign/Research";


const T = "Research — Canton Open Intelligence";
const D = "Published long-form research on the Canton Network and institutional tokenization.";
export const Route = createFileRoute("/app/research/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: ResearchPage,
  errorComponent: ({ error }) => <main><h1>Research</h1><p className="lede">{error instanceof Error ? error.message : "Could not load research."}</p></main>,
});

function ResearchPage() {
  return <ResearchIndex />;
}
