import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { SiteLayout } from "@/components/site/SiteLayout";
import { PageHeader } from "@/components/site/PageHeader";
import { IntelStoryContent, fmt } from "@/components/site/IntelStoryContent";
import { getBlogPost } from "@/blog/blog.functions";
import { SHARE_SITE, SOCIAL_SITE } from "@/lib/share-meta";
import { socialSummary, socialTags } from "@/lib/story-social-meta";
import { stripFeedPrefix } from "@/lib/feed-stamp";
import { BlogWebResults } from "@/blog/BlogWebResults";
import "@/blog/blog.css";

const back = (
  <p className="bl-note">
    <Link to="/blog" search={{}}>
      See all posts
    </Link>
  </p>
);

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const post = await getBlogPost({ data: { slug: params.slug } });
    if (!post) throw notFound();
    return post;
  },
  headers: () => ({
    "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
  }),
  head: ({ params, loaderData: d }) => {
    if (!d) return { meta: [{ title: "Canton Signals Blog" }] };
    const description = socialSummary(stripFeedPrefix(d.item.description) || d.item.title);
    return {
      meta: [
        { title: `${d.item.title} | Canton Signals Blog` },
        { name: "description", content: description },
        ...socialTags(SOCIAL_SITE, {
          path: `/blog/${params.slug}`,
          title: d.item.title,
          description,
          image: d.image,
          type: "article",
        }),
      ],
      // The Signals page is the story's listed address; one canonical keeps search engines from seeing two copies.
      links: [{ rel: "canonical", href: `${SHARE_SITE}/signals/${params.slug}` }],
    };
  },
  notFoundComponent: () => (
    <SiteLayout>
      <PageHeader
        eyebrow="Blog"
        primary="Post not found."
        lede="This address does not match a published post."
      >
        {back}
      </PageHeader>
    </SiteLayout>
  ),
  errorComponent: () => (
    <SiteLayout>
      <PageHeader
        eyebrow="Blog"
        primary="This post did not load."
        lede="Reload the page to try again."
      >
        {back}
      </PageHeader>
    </SiteLayout>
  ),
  component: Post,
});

function Post() {
  const d = Route.useLoaderData();
  return (
    <SiteLayout>
      <div className="bl-read">
      <article className="bl bl-article">
        <nav className="bl-crumb" aria-label="Breadcrumb">
          <Link to="/blog" search={{}}>
            Blog
          </Link>
          {d.topic && (
            <Link to="/blog" search={{ topic: d.topic }}>
              {d.topic}
            </Link>
          )}
        </nav>
        <IntelStoryContent item={d.item} article={d.article} artErr="" feedLayout />
        <nav className="bl-near" aria-label="More posts">
          {d.newer && (
            <Link to="/blog/$slug" params={{ slug: d.newer.slug }}>
              <span>Newer</span>
              <b>{d.newer.title}</b>
            </Link>
          )}
          {d.older && (
            <Link to="/blog/$slug" params={{ slug: d.older.slug }}>
              <span>Older</span>
              <b>{d.older.title}</b>
            </Link>
          )}
        </nav>
        {!!d.related.length && (
          <section className="bl-related">
            <h2 className="bl-h">More on {d.topic}</h2>
            {d.related.map((p) => (
              <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="bl-post">
                <h3>{p.title}</h3>
                <div className="bl-meta">
                  {p.publishedAt && <span>{fmt(p.publishedAt)}</span>}
                  {p.source && <span>{p.source}</span>}
                </div>
              </Link>
            ))}
          </section>
        )}
      </article>
      <BlogWebResults key={d.item.id} title={d.item.title} />
      </div>
    </SiteLayout>
  );
}
