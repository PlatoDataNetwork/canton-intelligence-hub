import { createFileRoute } from "@tanstack/react-router";
import { IntelStory } from "@/intelligence-app/IntelStory";
import { findStory, type Article, type Item } from "@/intelligence-app/shared";
import { getIntelArticle, getIntelStoryBySlug } from "@/lib/intel-article.functions";

export const Route = createFileRoute("/app/intelligence/$slug")({
  loader: async ({ params }) => {
    const story = findStory(params.slug);
    if (story) {
      const article = await getIntelArticle({ data: { url: story.url } }).catch(() => null);
      return { story, article: (article ?? null) as Article | null, resolved: false };
    }
    const found = await getIntelStoryBySlug({ data: { slug: params.slug } }).catch(() => null);
    return { story: (found?.story ?? null) as Item | null, article: (found?.article ?? null) as Article | null, resolved: true };
  },
  head: ({ params, loaderData }) => {
    const headline = loaderData?.story?.title || params.slug.replace(/-/g, " ");
    const d = (loaderData?.story?.description || `${headline}. Canton Network intelligence.`).replace(/\s+/g, " ").slice(0, 160);
    // The public /intelligence/<slug> page is the canonical copy for search engines.
    return {
      meta: [{ title: `${headline} | Canton Intelligence` }, { name: "description", content: d }, { property: "og:title", content: headline }, { property: "og:description", content: d }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" }],
      links: [{ rel: "canonical", href: `https://canton.w3ai.io/intelligence/${params.slug}` }],
    };
  },
  component: StoryRoute,
});

function StoryRoute() {
  const { slug } = Route.useParams();
  const d = Route.useLoaderData();
  return <IntelStory key={slug} slug={slug} story={d.story} preloaded={d.article} resolved={d.resolved} />;
}
