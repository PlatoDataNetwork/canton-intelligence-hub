import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { RepoPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/repo/$")({
  head: () => ({ meta: [{ title: "Repository — Canton Open Intelligence" }, { name: "description", content: "Commit history, contributors, engineering signals and momentum for one Canton repository." }, { property: "og:title", content: "Repository — Canton Open Intelligence" }, { property: "og:description", content: "Commit history, contributors, engineering signals and momentum for one Canton repository." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: Page,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the repository."}</p></main>,
});
function Page() { return <RepoPage full={decodeURIComponent(Route.useParams()._splat ?? "")} />; }
