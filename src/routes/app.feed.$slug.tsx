import { createFileRoute } from "@tanstack/react-router";
import { FeedMount } from "@/components/dashboard/FeedMount";

export const Route = createFileRoute("/app/feed/$slug")({
  head: () => ({ meta: [{ title: "Canton Signal Feed — Canton Open Intelligence" }, { name: "description", content: "Live Canton Network and registry-company news, discovered from official sites and the web." }, { property: "og:title", content: "Canton Signal Feed — Canton Open Intelligence" }, { property: "og:description", content: "Live Canton Network and registry-company news, discovered from official sites and the web." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: FeedStory,
});

function FeedStory() {
  const { slug } = Route.useParams();
  return <FeedMount slug={slug} />;
}
