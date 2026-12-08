import { BriefingLoader } from "@/components/BriefingLoader";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { feedSlug } from "@/lib/feed-slug";
import { IntelStoryContent, KIND, fmt, topicOf, inline, type IntelItem, type IntelArticle } from "@/components/site/IntelStoryContent";
import { getIntelArticle, getIntelStoryBySlug } from "@/lib/intel-article.functions";
import SNAPSHOT from "@/lib/published-intel-snapshot";
import { POST_TAGLINE } from "@/lib/site-meta";

type Item = IntelItem;
type Article = IntelArticle;
export { inline };

const articleApi = () => (/(^|\.)w3ai\.io$/.test(location.hostname) ? "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app" : "") + "/api/public/canton-article";
const title = (s: string) => s.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const SITE = "https://canton.w3ai.io";
const findStory = (slug: string) => (SNAPSHOT as Item[]).find((i) => feedSlug(i.title || "") === slug) ?? null;

export const Route = createFileRoute("/feed_/$slug")({
  loader: async ({ params }) => {
    const story = findStory(params.slug);
    if (story) {
      const article = await getIntelArticle({ data: { url: story.url } }).catch(() => null);
      if (!article && story.source_type !== "github") return { story: null, article: null, resolved: true };
      return { story, article, resolved: true };
    }
    // Newer than the built-in list: resolve story + article together on the server.
    const found = await getIntelStoryBySlug({ data: { slug: params.slug } }).catch(() => null);
    return { story: (found?.story ?? null) as Item | null, article: found?.article ?? null, resolved: true };
  },
  head: ({ params, loaderData }) => {
    const story = loaderData?.story;
    const url = `${SITE}/feed/${params.slug}`;
    const headline = story?.title || title(params.slug);
    const t = `${headline} | Canton Signals`;
    const d = (story?.description || `${headline}. Canton Network intelligence with full source attribution from Canton Signals.`).replace(/\s+/g, " ").slice(0, 160);
    const published = story?.published_at || story?.fetched_at || undefined;
    const meta: Record<string, string>[] = [
      { title: t }, { name: "description", content: POST_TAGLINE },
      { property: "og:title", content: headline }, { property: "og:description", content: POST_TAGLINE },
      { property: "og:type", content: "article" }, { property: "og:url", content: url },
      { property: "og:site_name", content: "Canton Signals" },
      { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:title", content: headline }, { name: "twitter:description", content: POST_TAGLINE },
    ];
    if (published) meta.push({ property: "article:published_time", content: published });
    meta.push({ property: "article:author", content: "Canton Signals" });
    meta.push({ property: "article:section", content: "Intelligence" });
    if (!story) meta.push({ name: "robots", content: "noindex" });
    const article = {
      "@context": "https://schema.org", "@type": "NewsArticle",
      headline: headline.slice(0, 110), description: d, url, mainEntityOfPage: { "@type": "WebPage", "@id": url },
      ...(published ? { datePublished: published, dateModified: story?.fetched_at || published } : {}),
      author: { "@type": "Organization", name: "Canton Signals" },
      publisher: { "@type": "Organization", name: "Infiniti Markets LLC", url: SITE },
      articleSection: "Intelligence", isAccessibleForFree: true,
      ...(story?.url && !story.url.startsWith(SITE) ? { isBasedOn: story.url } : {}),
    };
    const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE },
      { "@type": "ListItem", position: 2, name: "Intelligence", item: `${SITE}/feed` },
      { "@type": "ListItem", position: 3, name: headline, item: url },
    ] };
    return { meta, links: [{ rel: "canonical", href: url }], scripts: story ? [{ type: "application/ld+json", children: JSON.stringify(article) }, { type: "application/ld+json", children: JSON.stringify(crumbs) }] : [] };
  },
  component: Story,
});

function Story() {
  const { slug } = Route.useParams();
  const data = Route.useLoaderData();
  const { story, article: preloaded } = data;
  const resolved = "resolved" in data && !!data.resolved;
  const [item, setItem] = useState<Item | null | undefined>(story ?? undefined);
  const [article, setArticle] = useState<Article | null>((preloaded as Article | null) ?? null);
  const [artErr, setArtErr] = useState("");
    useEffect(() => {
    let live = true;
    // Show rewritten stories from the built-in list instantly; check the live list only when needed.
    const quick = story;
    if (quick) { setItem(quick); return; }
    if (resolved) { setItem(null); return; }
    const synced = fetch("/api/public/feed-items?all=1").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items as Item[]) || []).catch(() => [] as Item[]);
    synced.then((a) => { if (live) setItem(a.find((i) => feedSlug(i.title || "") === slug) ?? null); });
    return () => { live = false; };
  }, [slug]);
  useEffect(() => {
    if (!item) return;
    if (preloaded && item.url === story?.url) { setArticle(preloaded as Article); return; }
    let live = true;
    setArticle(null); setArtErr("");
    fetch(articleApi(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: item.url }) })
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok || !d?.article?.markdown) throw new Error(d?.error || "The full article could not be retrieved."); return d.article as Article; })
      .then((a) => live && setArticle(a)).catch(() => { if (live && item.source_type !== "github") setItem(null); });
    return () => { live = false; };
  }, [item]);

  // Related stories: same topic first, then same publisher, newest first.
  const related = useMemo(() => {
    if (!item) return [] as Item[];
    const topic = topicOf(item);
    return (SNAPSHOT as Item[])
      .filter((i) => i.url !== item.url)
      .map((i) => ({ i, s: (topicOf(i) === topic ? 2 : 0) + (i.host && i.host === item.host ? 1 : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || String(b.i.published_at || b.i.fetched_at).localeCompare(String(a.i.published_at || a.i.fetched_at)))
      .slice(0, 6)
      .map((x) => x.i);
  }, [item]);

  return (
    <SiteLayout>
      <div className={item ? "intel-story-layout site-sec" : ""}>
      <div className="intel-story-main">
      <p className="intel-back"><Link to="/feed">← All intelligence</Link></p>
      <article className={item ? "" : "site-sec"} style={item ? undefined : { maxWidth: 780, margin: "0 auto" }}>
        {item === undefined && <BriefingLoader />}
        {item === null && (<><h1 className="site-h1" style={{ textAlign: "left" }}>Signal not found</h1><p className="site-p">This signal is no longer in the feed. <Link to="/feed">Browse the latest signals</Link>.</p></>)}
        {item && (
          <>
            <IntelStoryContent item={item} article={article} artErr={artErr} />
          </>
        )}
      </article>
      </div>
      {item && related.length > 0 && (
        <aside className="intel-related" aria-label="Related intelligence">
          <h2>Related intelligence</h2>
          {related.map((r) => (
            <Link key={r.id} to="/feed/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
              <div className="irc-meta"><span>{KIND[r.source_type] || r.source_type}</span><span>{r.host || "Source"}</span></div>
              <b>{r.title}</b>
              {r.description && <p>{r.description}</p>}
              <div className="irc-foot"><span>Canton Signals</span><span>{fmt(r.published_at || r.fetched_at)}</span></div>
            </Link>
          ))}
        </aside>
      )}
      </div>
    </SiteLayout>
  );
}
