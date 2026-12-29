import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { FeedMount } from "@/components/dashboard/FeedMount";
import { getFeedStoryShare } from "@/lib/feed-story.functions";
import { SHARE_SITE, SOCIAL_SITE } from "@/lib/share-meta";
import { socialTags } from "@/lib/story-social-meta";
import { MOVED_SIGNALS } from "@/lib/moved-signals";
import { POST_TAGLINE } from "@/lib/site-meta";

const FEED_TITLE = "Canton Signal Feed — Canton Signals";

export const Route = createFileRoute("/_dashboard/signals/$slug")({
  // The loader runs on the server so X and other link-preview crawlers get the story's own tags; the page
  // itself still renders in the browser only. A failed or slow lookup keeps the generic tags.
  loader: async ({ params }) => {
    let share: Awaited<ReturnType<typeof getFeedStoryShare>> = { status: "error" };
    try {
      share = await getFeedStoryShare({ data: { slug: params.slug } });
    } catch {
      // keep "error": the page answers 200 with the generic tags
    }
    // Addresses already shared for a story that never got its article; a stored article takes over by itself.
    const moved = share.status === "missing" ? MOVED_SIGNALS.get(params.slug) : undefined;
    if (moved) throw moved.slug ? redirect({ to: "/signals/$slug", params: { slug: moved.slug }, statusCode: 307 }) : redirect({ to: "/signals", statusCode: 307 });
    // A real 404 only from the server, and only when the lookup worked and found no story.
    if (share.status === "missing" && typeof window === "undefined") throw notFound();
    return { share: share.status === "ok" ? share : null };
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
