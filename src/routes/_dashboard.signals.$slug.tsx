import { createFileRoute } from "@tanstack/react-router";
import { FeedMount } from "@/components/dashboard/FeedMount";
import { getFeedStoryShare } from "@/lib/feed-story.functions";
import { SHARE_SITE, SOCIAL_SITE } from "@/lib/share-meta";
import { socialTags } from "@/lib/story-social-meta";
import { POST_TAGLINE } from "@/lib/site-meta";

const FEED_TITLE = "Canton Signal Feed — Canton Signals";

export const Route = createFileRoute("/_dashboard/signals/$slug")({
  // The loader runs on the server so X and other link-preview crawlers get the story's own tags; the page
  // itself still renders in the browser only. A failed lookup keeps the generic tags.
  loader: async ({ params }) => {
    try {
      return { share: await getFeedStoryShare({ data: { slug: params.slug } }) };
    } catch {
      return { share: null };
    }
  },
  head: ({ params, loaderData }) => {
    const s = loaderData?.share;
    const title = s?.title || FEED_TITLE;
    const summary = s?.summary || POST_TAGLINE;
    const path = `/signals/${params.slug}`;
    return {
      meta: [
        { title: s ? `${s.title} | Canton Signals` : FEED_TITLE },
        { name: "description", content: summary },
        // Automated GitHub events (stars, forks, commits …) are a line or two of text: readable, but kept out of search.
        ...(s?.sourceType === "github" ? [{ name: "robots", content: "noindex, follow" }] : []),
        ...socialTags(SOCIAL_SITE, { path, title, description: summary, image: s?.image, type: s ? "article" : "website" }),
      ],
      links: [{ rel: "canonical", href: SHARE_SITE + path }],
    };
  },
  ssr: "data-only",
  component: FeedStory,
});

function FeedStory() {
  const { slug } = Route.useParams();
  return <FeedMount slug={slug} />;
}
