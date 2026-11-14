import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { CardList, type ListCard } from "@/components/dashboard/CardList";

type Spot = { id: string; pid: string; name: string; title: string; desc: string };

const spotQuery = queryOptions({
  queryKey: ["spotlights"],
  queryFn: async (): Promise<ListCard[]> => {
    const [s, r] = await Promise.all([fetch("/canton/research/spotlights.json?v=2"), fetch("/canton/data/registry.json")]);
    if (!s.ok || !r.ok) throw new Error("Could not load spotlights.");
    const spots = (await s.json()) as Spot[];
    const reg = (await r.json()) as { projects: { id: string; categories?: string[] }[] };
    const cat = new Map(reg.projects.map((p) => [p.id, p.categories?.[0] || "Other"]));
    return spots.map((x) => {
      const c = cat.get(x.pid) || "Other";
      return { id: x.id, kind: `${c} · ${x.name}`, title: x.title, desc: x.desc, cat: c, q: `${x.name} ${x.title} ${x.desc}`.toLowerCase() };
    });
  },
  staleTime: 60 * 60_000,
});

const T = "Canton Spotlight — Canton Open Intelligence";
const D = "Every Canton ecosystem company, profiled.";
export const Route = createFileRoute("/app/spotlight/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(spotQuery),
  component: SpotlightPage,
  errorComponent: ({ error }) => <main><h1>Canton Spotlight</h1><p className="lede">{error instanceof Error ? error.message : "Could not load spotlights."}</p></main>,
});

function SpotlightPage() {
  const { data } = useSuspenseQuery(spotQuery);
  return <CardList eyebrow="Signals" title="Canton Spotlight" lede={D} items={data} label="companies or topics" />;
}
