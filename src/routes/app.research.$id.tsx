import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { ResearchArticle } from "@/components/redesign/Research";
import { SpotlightArticle, spotlightQuery } from "@/components/redesign/Content";

export const Route = createFileRoute("/app/research/$id")({
  head: () => ({ meta: [{ title: "Research article — Canton Open Intelligence" }, { name: "description", content: "Long-form Infiniti Research on the Canton Network and institutional tokenization." }, { property: "og:title", content: "Research article — Canton Open Intelligence" }, { property: "og:description", content: "Long-form Infiniti Research on the Canton Network and institutional tokenization." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context, params }) => Promise.all([context.queryClient.ensureQueryData(snapshotQuery), params.id.startsWith("spotlight-") ? context.queryClient.ensureQueryData(spotlightQuery) : null]),
  component: Page,
});

function Page() {
  const { id } = Route.useParams();
  return id.startsWith("spotlight-") ? <SpotlightArticle key={id} id={id} /> : <ResearchArticle key={id} id={id} />;
}
