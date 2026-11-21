import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { feedSlug } from "@/lib/feed-slug";
import { stripFeedPrefix, stripLeadFeedLine } from "@/lib/feed-stamp";
import { getIntelArticle, getIntelStoryBySlug } from "@/lib/intel-article.functions";
import SNAPSHOT from "@/data/intel-snapshot.json";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
type Article = { markdown: string; sourceUrl?: string; author?: string; truncated?: boolean };

const articleApi = () => (/(^|\.)w3ai\.io$/.test(location.hostname) ? "https://canton-ecosystem-compass.lovable.app" : "") + "/api/public/canton-article";
const title = (s: string) => s.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

const SITE = "https://canton.w3ai.io";
const findStory = (slug: string) => (SNAPSHOT as Item[]).find((i) => feedSlug(i.title || "") === slug) ?? null;

export const Route = createFileRoute("/intelligence_/$slug")({
  loader: async ({ params }) => {
    const story = findStory(params.slug);
    if (story) {
      const article = await getIntelArticle({ data: { url: story.url } }).catch(() => null);
      return { story, article };
    }
    // Newer than the built-in list: resolve story + article together on the server.
    const found = await getIntelStoryBySlug({ data: { slug: params.slug } }).catch(() => null);
    return { story: (found?.story ?? null) as Item | null, article: found?.article ?? null, resolved: true };
  },
  head: ({ params, loaderData }) => {
    const story = loaderData?.story;
    const url = `${SITE}/intelligence/${params.slug}`;
    const headline = story?.title || title(params.slug);
    const t = `${headline} | Canton Signals`;
    const d = (story?.description || `${headline}. Canton Network intelligence with full source attribution from Canton Signals.`).replace(/\s+/g, " ").slice(0, 160);
    const published = story?.published_at || story?.fetched_at || undefined;
    const meta: Record<string, string>[] = [
      { title: t }, { name: "description", content: d },
      { property: "og:title", content: headline }, { property: "og:description", content: d },
      { property: "og:type", content: "article" }, { property: "og:url", content: url },
      { property: "og:site_name", content: "Canton Signals" },
      { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:title", content: headline }, { name: "twitter:description", content: d },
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
      { "@type": "ListItem", position: 2, name: "Intelligence", item: `${SITE}/intelligence` },
      { "@type": "ListItem", position: 3, name: headline, item: url },
    ] };
    return { meta, links: [{ rel: "canonical", href: url }], scripts: [{ type: "application/ld+json", children: JSON.stringify(article) }, { type: "application/ld+json", children: JSON.stringify(crumbs) }] };
  },
  component: Story,
});

const KIND: Record<string, string> = { github: "GitHub", muse: "CANTON BRIEFING", search: "News", site: "Website" };
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

// Same topic rules and date stamp as the dashboard Signal Feed reader, so both pages match.
function topicOf(i: Item) {
  const t = `${i.title} ${i.description || ""}`.toLowerCase();
  if (/sec\b|regulat|commodity|compliance|legal|policy/.test(t)) return "Regulation";
  if (/partner|collaborat|integrat|joins|adopt/.test(t)) return "Partnerships";
  if (/hack|exploit|security|outage|vulnerab|risk/.test(t)) return "Security";
  if (/fund|raise|invest|grant|valuation|acqui/.test(t)) return "Funding";
  if (/launch|release|product|mainnet|pilot|deploy|upgrade|ship/.test(t)) return "Product";
  return "Ecosystem";
}
function stamp(d: string | null) {
  if (!d) return "Date unavailable";
  const dt = new Date(d);
  return `${dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" })}`;
}

// Bare web addresses become links too, so every URL in a story is clickable.
export function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s<]+|www\.[^\s<]+)/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1]) out.push(<a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>);
    else if (m[3]) out.push(<strong key={k++}>{m[3]}</strong>);
    else {
      const raw = m[4] ?? "";
      const trail = raw.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
      const url = raw.slice(0, raw.length - trail.length);
      out.push(<a key={k++} href={url.startsWith("www.") ? `https://${url}` : url} target="_blank" rel="noopener noreferrer">{url}</a>);
      if (trail) out.push(trail);
    }
    last = re.lastIndex;
  }
  out.push(s.slice(last));
  return out;
}

const etStamp = (d: string | null) => {
  if (!d) return "Date unavailable";
  const dt = new Date(d), tz = "America/New_York";
  return `${dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: tz })} · ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })} ET`;
};

function Markdown({ text, skip }: { text: string; skip: string }) {
  // Group lines into headings, lists and paragraphs; single line breaks still separate blocks.
  type Block = { kind: "h2" | "h3" | "p"; text: string } | { kind: "ul" | "ol"; items: string[] };
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) { blocks.push({ kind: "p", text: "" }); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { if ((h[2] ?? "").trim() !== skip.trim()) blocks.push({ kind: (h[1] ?? "").length <= 2 ? "h2" : "h3", text: h[2] ?? "" }); continue; }
    const ul = line.match(/^[-*•]\s+(.*)$/), ol = line.match(/^\d+[.)]\s+(.*)$/);
    if (ul || ol) { const kind = ul ? "ul" : "ol"; const item = (ul ?? ol)![1] ?? ""; if (last && last.kind === kind) last.items.push(item); else blocks.push({ kind, items: [item] }); continue; }
    if (last && last.kind === "p" && "text" in last && last.text) last.text += " " + line; else blocks.push({ kind: "p", text: line });
  }
  return (
    <div className="intel-body">
      {blocks.map((b, i) => {
        if (b.kind === "ul" || b.kind === "ol") { const L = b.kind; return <L key={i} className="site-p intel-list">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</L>; }
        if (!("text" in b) || !b.text) return null;
        if (b.kind === "h2") return <h2 key={i} className="site-h2" style={{ fontSize: 22, marginTop: 32 }}>{inline(b.text)}</h2>;
        if (b.kind === "h3") return <h3 key={i} style={{ marginTop: 24 }}>{inline(b.text)}</h3>;
        return <p key={i} className="site-p">{inline(b.text)}</p>;
      })}
    </div>
  );
}

function Story() {
  const { slug } = Route.useParams();
  const data = Route.useLoaderData();
  const { story, article: preloaded } = data;
  const resolved = "resolved" in data && !!data.resolved;
  const [item, setItem] = useState<Item | null | undefined>(story ?? undefined);
  const [article, setArticle] = useState<Article | null>((preloaded as Article | null) ?? null);
  const [artErr, setArtErr] = useState("");
  const navigate = useNavigate();
  // Missing story or missing article text: send readers back to the Intelligence page.
  useEffect(() => { if (item === null || artErr) navigate({ to: "/intelligence", replace: true }); }, [item, artErr, navigate]);
  useEffect(() => {
    let live = true;
    // Show rewritten stories from the built-in list instantly; check the live list only when needed.
    const quick = story;
    if (quick) { setItem(quick); return; }
    if (resolved) { setItem(null); return; }
    const synced = fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items as Item[]) || []).catch(() => [] as Item[]);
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
      .then((a) => live && setArticle(a)).catch((e) => live && setArtErr(e.message));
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
      <article className={item ? "" : "site-sec"} style={item ? undefined : { maxWidth: 780, margin: "0 auto" }}>
        <p className="site-p" style={{ marginBottom: 28 }}><Link to="/intelligence">← All intelligence</Link></p>
        {item === undefined && <p className="site-p">Loading story…</p>}
        {item === null && (<><h1 className="site-h1" style={{ textAlign: "left" }}>Story not found</h1><p className="site-p">This story is no longer in the feed. <Link to="/intelligence">Browse the latest signals</Link>.</p></>)}
        {item && (
          <>
            <div className="site-eyebrow">{KIND[item.source_type] || item.source_type}</div>
            <h1 className="site-h1" style={{ textAlign: "left", fontSize: "clamp(28px, 4vw, 44px)" }}>{item.title}</h1>
            <p className="site-p">Canton Signal Feed ({etStamp(item.published_at || item.fetched_at)})</p>
            {stripFeedPrefix(item.description) && <p className="site-p" style={{ fontSize: 17 }}>{inline(stripFeedPrefix(item.description))}</p>}
            <div style={{ marginTop: 24 }}>
              {!article && !artErr && <div className="feed-article-skeleton" aria-busy="true" aria-label="Loading article" style={{ display: "grid", gap: 12 }}>{[100, 94, 97, 60].map((w) => <i key={w} style={{ display: "block", height: 12, width: `${w}%`, borderRadius: 6, background: "var(--border)", opacity: 0.5 }} />)}</div>}
              {artErr && <p className="site-p">Full article unavailable: {artErr}</p>}
              {article && <Markdown text={stripLeadFeedLine(article.markdown)} skip={item.title} />}
              {article?.truncated && <p className="site-p">This source was too long to show in full. Open the original for the complete page.</p>}
            </div>
            <section className="intel-meta-grid">
              <div><span>Topic</span><b>{topicOf(item)}</b></div>
              <div><span>Provenance</span><b>Live web scan, matched against the project registry</b></div>
              <div className="wide"><span>Scope</span><div><span className="intel-chip">Canton Network</span></div></div>
            </section>
            <section className="intel-attr">
              <h3>Sources &amp; attribution</h3>
              <dl>
                <div><dt>Published</dt><dd className="strong">{stamp(item.published_at || item.fetched_at)}</dd></div>
                <div><dt>Source</dt><dd className="name">{item.host || "Source"}</dd></div>
                <div><dt>Publisher</dt><dd>{item.host ? <a href={`https://${item.host}`} target="_blank" rel="noopener noreferrer">{item.host}</a> : "The publisher did not list a web address."}</dd></div>
                <div className="wide"><dt>Source page</dt><dd>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a> : "The feed did not publish this story's article address."}</dd></div>
              </dl>
              {item.source_type === "muse" && <p className="dmca">Original publisher article links were not supplied with this briefing.</p>}
              <p className="dmca">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this story is published by Canton Signals, owned and published by Infiniti Markets LLC, and summarizes the reporting of the publishers named above, links to their original work where an address is supplied, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to {item.host || "Source"}”). All rights in the underlying reporting remain with the publishers listed; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p>
            </section>
          </>
        )}
      </article>
      {item && related.length > 0 && (
        <aside className="intel-related" aria-label="Related intelligence">
          <h2>Related intelligence</h2>
          {related.map((r) => (
            <Link key={r.id} to="/intelligence/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
              <div className="irc-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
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
