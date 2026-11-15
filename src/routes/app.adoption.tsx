import { createFileRoute } from "@tanstack/react-router";
import { snapshotQuery } from "@/components/redesign/data";
import { AdoptionPage } from "@/components/redesign/Analytics";

export const Route = createFileRoute("/app/adoption")({
  head: () => ({ meta: [{ title: "Adoption evidence ladder — Canton Open Intelligence" }, { name: "description", content: "Canton projects placed on a quoted, source-backed adoption evidence ladder." }, { property: "og:title", content: "Adoption evidence ladder — Canton Open Intelligence" }, { property: "og:description", content: "Canton projects placed on a quoted, source-backed adoption evidence ladder." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(snapshotQuery),
  component: AdoptionPage,
  errorComponent: ({ error }) => <main><h1>Data not loaded</h1><p className="lede">{error instanceof Error ? error.message : "Could not load this page."}</p></main>,
});
