import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ResearchArchive, type ArchiveDoc } from "@/components/dashboard/ResearchArchive";

type Spot = { id: string; pid: string; name: string; title: string; desc: string; org?: string; sub?: string; summary?: string };

const spotQuery = queryOptions({
  queryKey: ["spotlights"],
  queryFn: async (): Promise<ArchiveDoc[]> => {
    const [s, r] = await Promise.all([fetch("/canton/research/spotlights.json?v=2"), fetch("/canton/data/registry.json")]);
    if (!s.ok || !r.ok) throw new Error("Could not load showcases.");
    const spots = (await s.json()) as Spot[];
    const reg = (await r.json()) as { projects: { id: string; categories?: string[] }[] };
    const cat = new Map(reg.projects.map((p) => [p.id, p.categories?.[0] || "Other"]));
    return spots.map((x) => ({ id: x.id, kind: cat.get(x.pid) || "Other", date: "", author: "Canton Signals|Showcase", source: x.name, title: x.sub || x.title, desc: x.summary || x.desc, org: x.org || x.name }));
  },
  staleTime: 60 * 60_000,
});

const T = "Canton Showcase — Canton Open Intelligence";
const D = "Every Canton ecosystem company, profiled.";
export const Route = createFileRoute("/app/showcase/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(spotQuery),
  component: ShowcasePage,
  errorComponent: ({ error }) => <main><h1>Canton Showcase</h1><p className="lede">{error instanceof Error ? error.message : "Could not load showcases."}</p></main>,
});

function ShowcasePage() {
  const { data } = useSuspenseQuery(spotQuery);
  return <ResearchArchive items={data} title="Canton Showcase." lede={D} head="COMPANY SHOWCASES" placeholder="Search companies..." storageKey="ci-showcase-view" base="research" />;
}
