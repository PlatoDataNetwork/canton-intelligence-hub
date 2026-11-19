import { createFileRoute } from "@tanstack/react-router";
import { IntelStory } from "@/intelligence-app/IntelStory";
import { findStory, type Article, type Item } from "@/intelligence-app/shared";
import { getIntelArticle, getIntelStoryBySlug } from "@/lib/intel-article.functions";

// Visitor-facing host (see project memory: links stay on canton.w3ai.io).
const SITE = "https://canton.w3ai.io";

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
    const story = loaderData?.story ?? null;
    const url = `${SITE}/app/intelligence/${params.slug}`;
    const headline = story?.title || params.slug.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
    const t = `${headline} | Canton Intelligence`;
    const d = (story?.description || `${headline}. Canton Network intelligence with full source attribution from Canton Open Intelligence.`).replace(/\s+/g, " ").slice(0, 160);
    const published = story?.published_at || story?.fetched_at || undefined;
    const meta: Record<string, string>[] = [
      { title: t }, { name: "description", content: d },
      { property: "og:title", content: headline }, { property: "og:description", content: d },
      { property: "og:type", content: "article" }, { property: "og:url", content: url },
      { property: "og:site_name", content: "Canton Open Intelligence" },
      { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:title", content: headline }, { name: "twitter:description", content: d },
    ];
    if (published) meta.push({ property: "article:published_time", content: published });
    if (story?.host) meta.push({ property: "article:author", content: story.host });
    meta.push({ property: "article:section", content: "Intelligence" });
    if (!story) meta.push({ name: "robots", content: "noindex" });
    const article = {
      "@context": "https://schema.org", "@type": "NewsArticle",
      headline: headline.slice(0, 110), description: d, url, mainEntityOfPage: { "@type": "WebPage", "@id": url },
      ...(published ? { datePublished: published, dateModified: story?.fetched_at || published } : {}),
      author: { "@type": "Organization", name: story?.host || "Canton Open Intelligence" },
      publisher: { "@type": "Organization", name: "Canton Open Intelligence", url: SITE },
      articleSection: "Intelligence", isAccessibleForFree: true,
      ...(story?.url && !story.url.startsWith(SITE) ? { isBasedOn: story.url } : {}),
    };
    const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE },
      { "@type": "ListItem", position: 2, name: "Intelligence", item: `${SITE}/app/intelligence` },
      { "@type": "ListItem", position: 3, name: headline, item: url },
    ] };
    return { meta, links: [{ rel: "canonical", href: url }], scripts: [{ type: "application/ld+json", children: JSON.stringify(article) }, { type: "application/ld+json", children: JSON.stringify(crumbs) }] };
  },
  component: StoryRoute,
});

function StoryRoute() {
  const { slug } = Route.useParams();
  const d = Route.useLoaderData();
  return <IntelStory key={slug} slug={slug} story={d.story} preloaded={d.article} resolved={d.resolved} />;
}
