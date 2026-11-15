import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { ProjectProfile } from "@/components/redesign/ProjectProfile";

type S = { tab?: string; r?: string; new?: string };
export const Route = createFileRoute("/app/project/$id")({
  validateSearch: (s: Record<string, unknown>): S => { const o: S = {}; for (const k of ["tab", "r", "new"] as const) if (typeof s[k] === "string" || typeof s[k] === "number") o[k] = String(s[k]); return o; },
  head: () => ({ meta: [{ title: "Project profile — Canton Open Intelligence" }, { name: "description", content: "Sourced project profile: identity, details, development activity, relationships and evidence." }, { property: "og:title", content: "Project profile — Canton Open Intelligence" }, { property: "og:description", content: "Sourced project profile: identity, details, development activity, relationships and evidence." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: Page,
  errorComponent: ({ error }) => <main><h1>Project</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the project."}</p></main>,
});

function Page() {
  const { id } = Route.useParams();
  const s = Route.useSearch();
  // Live workspace tabs are rendered by the existing research workspace in the /app layout.
  if (s.tab || s.r || s.new) return null;
  return <ProjectProfile id={decodeURIComponent(id)} />;
}
