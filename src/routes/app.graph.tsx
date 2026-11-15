import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { GraphPage } from "@/components/redesign/Analytics";

type S = { focus?: string };
export const Route = createFileRoute("/app/graph")({
  validateSearch: (s: Record<string, unknown>): S => (typeof s["focus"] === "string" ? { focus: s["focus"] } : {}),
  head: () => ({ meta: [{ title: "Intelligence graph — Canton Open Intelligence" }, { name: "description", content: "Evidence-cited relationships, repositories and roles around each Canton project." }, { property: "og:title", content: "Intelligence graph — Canton Open Intelligence" }, { property: "og:description", content: "Evidence-cited relationships, repositories and roles around each Canton project." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: Page,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the graph."}</p></main>,
});
function Page() { const f = Route.useSearch().focus; return f ? <GraphPage focus={f} /> : <GraphPage />; }
