import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { CardList, type ListCard } from "@/components/dashboard/CardList";

type Doc = { id: string; kind: string; date: string; title: string; desc: string };

const researchQuery = queryOptions({
  queryKey: ["research-docs"],
  queryFn: async (): Promise<ListCard[]> => {
    const [core, library, rwa] = (await Promise.all(["core-2026", "library-2026", "rwa-2026"].map(async (f) => {
      const r = await fetch(`/canton/research/${f}.json`);
      if (!r.ok) throw new Error("Could not load research.");
      return (await r.json()) as Doc[];
    }))) as [Doc[], Doc[], Doc[]];
    // Newest first: the library catalog is appended in publication order, so reverse it ahead of the core set.
    return [rwa, library.slice().reverse(), core].flat().map((d) => ({ id: d.id, kind: `${d.kind} · ${d.date}`, title: d.title, desc: d.desc, cat: d.kind, q: `${d.title} ${d.desc} ${d.kind}`.toLowerCase() }));
  },
  staleTime: 60 * 60_000,
});

const T = "Research — Canton Open Intelligence";
const D = "Published long-form research on the Canton Network and institutional tokenization.";
export const Route = createFileRoute("/app/research/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(researchQuery),
  component: ResearchPage,
  errorComponent: ({ error }) => <main><h1>Research</h1><p className="lede">{error instanceof Error ? error.message : "Could not load research."}</p></main>,
});

function ResearchPage() {
  const { data } = useSuspenseQuery(researchQuery);
  return <CardList eyebrow="Research signals" title="Research" lede={D} items={data} label="research" />;
}
