import { createFileRoute, notFound } from "@tanstack/react-router";

import { SignalV2Detail } from "@/components/signals-v2/SignalsV2";
import { jsonLd } from "@/lib/json-ld";
import { getSignalV2 } from "@/lib/signals-v2.functions";

export const Route = createFileRoute("/_dashboard/signals-v2/$slug")({
  loader: async ({ params }) => { const r = await getSignalV2({ data: { slug: params.slug } }); if (!r) throw notFound(); return r; },
  head: ({ params, loaderData }) => {
    const a = loaderData?.article;
    const t = a ? `${a.title} | Canton Signals` : "Signal unavailable | Canton Signals";
    const d = (a?.summary || "Canton Network intelligence with full source attribution.").slice(0, 160);
    return {
      meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: a?.title || t }, { property: "og:description", content: d }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" }, ...(a ? [{ property: "article:published_time", content: a.published_at }] : [{ name: "robots", content: "noindex" }])],
      links: [{ rel: "canonical", href: `https://canton.w3ai.io/signals-v2/${params.slug}` }],
      scripts: a ? [{ type: "application/ld+json", children: jsonLd({ "@context": "https://schema.org", "@type": "NewsArticle", headline: a.title, description: a.summary, datePublished: a.published_at, author: { "@type": "Organization", name: "Infiniti Research" }, publisher: { "@type": "Organization", name: "Canton Signals" }, citation: a.sources.map((s) => s.url) }) }] : [],
    };
  },
  notFoundComponent: () => <p style={{ padding: 40 }}>This signal is not available.</p>,
  component: Page,
});
function Page() {
  const { article, related } = Route.useLoaderData();
  return <SignalV2Detail article={article} related={related} base="/signals-v2" />;
}
