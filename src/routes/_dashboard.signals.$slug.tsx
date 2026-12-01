import { createFileRoute } from "@tanstack/react-router";
import { FeedMount } from "@/components/dashboard/FeedMount";
import { POST_TAGLINE } from "@/lib/site-meta";

export const Route = createFileRoute("/_dashboard/signals/$slug")({
  head: () => ({ meta: [{ title: "Canton Signal Feed — Canton Signals" }, { name: "description", content: POST_TAGLINE }, { property: "og:title", content: "Canton Signal Feed — Canton Signals" }, { property: "og:description", content: POST_TAGLINE }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:description", content: POST_TAGLINE }] }),
  ssr: false,
  component: FeedStory,
});

function FeedStory() {
  const { slug } = Route.useParams();
  return <FeedMount slug={slug} />;
}
