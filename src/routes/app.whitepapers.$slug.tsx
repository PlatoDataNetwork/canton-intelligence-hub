import { createFileRoute } from "@tanstack/react-router";
import { WhitepaperReader, DOCS } from "@/components/redesign/Content";

export const Route = createFileRoute("/app/whitepapers/$slug")({
  head: ({ params }) => {
    const d = DOCS[params.slug as keyof typeof DOCS] ?? DOCS["canton-network-ecosystem-deep-dive"];
    const t = `${d.title} — Infiniti Signals white paper`;
    return { meta: [{ title: t }, { name: "description", content: d.desc }, { property: "og:title", content: t }, { property: "og:description", content: d.desc }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" }] };
  },
  ssr: false,
  component: Page,
});

function Page() {
  const { slug } = Route.useParams();
  return <WhitepaperReader key={slug} slug={slug} />;
}
