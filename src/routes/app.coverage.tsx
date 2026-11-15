import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { SourcesPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/coverage")({
  head: () => ({ meta: [{ title: "Sources & crawl coverage — Canton Open Intelligence" }, { name: "description", content: "What was crawled, what was not and why, across every Canton intelligence source." }, { property: "og:title", content: "Sources & crawl coverage — Canton Open Intelligence" }, { property: "og:description", content: "What was crawled, what was not and why, across every Canton intelligence source." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: SourcesPage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
