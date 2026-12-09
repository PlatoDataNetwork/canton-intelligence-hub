import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ResearchArchive, type ArchiveDoc } from "@/components/dashboard/ResearchArchive";

type Doc = { id: string; kind: string; date: string; author?: string; time?: string; title: string; desc: string };

const researchQuery = queryOptions({
  queryKey: ["research-docs"],
  queryFn: async (): Promise<ArchiveDoc[]> => {
    const [core, library, rwa, vals, deep] = (await Promise.all(["core-2026", "library-2026", "rwa-2026", "validators-2026", "deepdives-2026"].map(async (f) => {
      const r = await fetch(`/canton/research/${f}.json`);
      if (!r.ok) throw new Error("Could not load research.");
      return (await r.json()) as Doc[];
    }))) as [Doc[], Doc[], Doc[], Doc[], Doc[]];
    // Newest first: the library catalog is appended in publication order, so reverse it ahead of the core set.
    const tag = (list: Doc[], source: string) => list.map((d) => ({ id: d.id, kind: d.kind, date: d.date, time: d.time, author: "Canton Signals", source, title: d.title, desc: d.desc }));
    return [...tag(deep, "Infiniti Deep Dive"), ...tag(vals, "Validator Series"), ...tag(rwa, "RWA Series"), ...tag(library.slice().reverse(), "Research Library"), ...tag(core, "Core Research")];
  },
  staleTime: 60 * 60_000,
});

const T = "Canton Network Research and Deep Dives — Canton Signals";
const D = "Long-form research on the Canton Network, institutional tokenization, ecosystem companies and the CIPX index, written and sourced by Canton Signals.";
export const Route = createFileRoute("/_dashboard/research/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(researchQuery),
  component: ResearchPage,
  errorComponent: ({ error }) => <main><h1>Research</h1><p className="lede">{error instanceof Error ? error.message : "Could not load research."}</p></main>,
});

function ResearchPage() {
  const { data } = useSuspenseQuery(researchQuery);
  return <ResearchArchive items={data} eyebrow="Canton Signals · Research" title="Canton Research." secondary="Long-form and sourced." lede="Long-form research on the Canton Network, institutional tokenization and real-world assets." footDate={false} card="feed" footLabel="Canton Signals" stampTop />;
}
