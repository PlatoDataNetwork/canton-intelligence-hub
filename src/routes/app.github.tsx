import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { GithubPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/github")({
  head: () => ({ meta: [{ title: "GitHub intelligence — Canton Open Intelligence" }, { name: "description", content: "Commit, contributor, release and momentum analytics for Canton ecosystem repositories." }, { property: "og:title", content: "GitHub intelligence — Canton Open Intelligence" }, { property: "og:description", content: "Commit, contributor, release and momentum analytics for Canton ecosystem repositories." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: GithubPage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
