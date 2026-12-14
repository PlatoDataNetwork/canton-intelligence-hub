import { createFileRoute } from "@tanstack/react-router";
import { IntelStory } from "@/intelligence-app/IntelStory";
import { findStory, type Article, type Item } from "@/intelligence-app/shared";
import { getIntelArticle, getIntelStoryBySlug } from "@/lib/intel-article.functions";
import { POST_TAGLINE } from "@/lib/site-meta";

export const Route = createFileRoute("/_dashboard/intelligence/$slug")({
  loader: async ({ params }) => {
    const story = findStory(params.slug);
    if (story) {
      const article = await getIntelArticle({ data: { url: story.url } }).catch(() => null);
      if (!article && story.source_type !== "github") return { story: null, article: null, resolved: true };
      return { story, article: (article ?? null) as Article | null, resolved: true };
    }
    const found = await getIntelStoryBySlug({ data: { slug: params.slug } }).catch(() => null);
    return { story: (found?.story ?? null) as Item | null, article: (found?.article ?? null) as Article | null, resolved: true };
  },
  head: ({ params, loaderData }) => {
    const headline = loaderData?.story?.title || params.slug.replace(/-/g, " ");
    // The Terminal /signals/<slug> page is the canonical copy for search engines.
    return {
      meta: [{ title: `${headline} | Canton Signals` }, { name: "description", content: POST_TAGLINE }, { property: "og:title", content: headline }, { property: "og:description", content: POST_TAGLINE }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:description", content: POST_TAGLINE }],
      links: [{ rel: "canonical", href: `https://canton.w3ai.io/signals/${params.slug}` }],
    };
  },
  component: StoryRoute,
});

function StoryRoute() {
  const { slug } = Route.useParams();
  const d = Route.useLoaderData();
  return <IntelStory key={slug} slug={slug} story={d.story} preloaded={d.article} resolved={d.resolved} />;
}
