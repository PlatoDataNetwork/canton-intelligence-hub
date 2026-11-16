import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { feedSlug } from "@/lib/feed-slug";
import { DISCLOSURE_SHORT } from "@/lib/disclosure";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
type Article = { markdown: string; sourceUrl?: string; author?: string; truncated?: boolean };

const articleApi = () => (/(^|\.)w3ai\.io$/.test(location.hostname) ? "https://canton-ecosystem-compass.lovable.app" : "") + "/api/public/canton-article";
const title = (s: string) => s.replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const Route = createFileRoute("/feed_/$slug")({
  head: ({ params }) => {
    const t = `${title(params.slug)} — Canton Signal Feed`;
    const d = "A Canton Signal Feed story with full source attribution, from Canton Open Intelligence.";
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }, { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary" }] };
  },
  component: Story,
});

const KIND: Record<string, string> = { github: "GitHub", muse: "Infiniti Briefing", search: "News", site: "Website", web: "Web" };
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    out.push(m[1] ? <a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a> : <strong key={k++}>{m[3]}</strong>);
    last = re.lastIndex;
  }
  out.push(s.slice(last));
  return out;
}

function Markdown({ text, skip }: { text: string; skip: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, i) => {
        const h = b.match(/^(#{1,6})\s+(.*)$/);
        if (h) { if ((h[2] ?? "").trim() === skip.trim()) return null; return (h[1] ?? "").length <= 2 ? <h2 key={i} className="site-h2" style={{ fontSize: 22, marginTop: 28 }}>{inline(h[2] ?? "")}</h2> : <h3 key={i} style={{ marginTop: 20 }}>{inline(h[2] ?? "")}</h3>; }
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*([-*]|\d+\.)\s+/.test(l))) return <ul key={i} className="site-p">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-*]|\d+\.)\s+/, ""))}</li>)}</ul>;
        return <p key={i} className="site-p">{lines.map((l, j) => <Fragment key={j}>{j > 0 && " "}{inline(l)}</Fragment>)}</p>;
      })}
    </>
  );
}

function Story() {
  const { slug } = Route.useParams();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [article, setArticle] = useState<Article | null>(null);
  const [artErr, setArtErr] = useState("");
  useEffect(() => {
    let live = true;
    const synced = fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items as Item[]) || []).catch(() => [] as Item[]);
    // Official registry news is shown in the dashboard feed but is not stored with synced stories.
    const official = fetch("/canton/data/registry.json").then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((R) => ((R.news || []) as { url: string; title: string; published?: string; fetched_at?: string }[]).map((n): Item => {
        let host: string | null = null; try { host = new URL(n.url).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
        return { id: n.url, url: n.url, title: n.title, description: null, host, source_type: "site", published_at: n.published || null, fetched_at: n.fetched_at || null };
      })).catch(() => [] as Item[]);
    Promise.all([synced, official]).then(([a, b]) => { if (live) { const all = [...a, ...b]; const slugs = all.map((i) => feedSlug(i.title || "")); let k = slugs.indexOf(slug); /* Older shared links (e.g. Muse social posts) used shorter slugs; match them by prefix. */ if (k < 0 && slug.length >= 30) k = slugs.findIndex((x) => x.startsWith(slug)); setItem(k >= 0 ? all[k] : null); } });
    return () => { live = false; };
  }, [slug]);
  useEffect(() => {
    if (!item) return;
    let live = true;
    setArticle(null); setArtErr("");
    fetch(articleApi(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: item.url }) })
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok || !d?.article?.markdown) throw new Error(d?.error || "The full article could not be retrieved."); return d.article as Article; })
      .then((a) => live && setArticle(a)).catch((e) => live && setArtErr(e.message));
    return () => { live = false; };
  }, [item]);

  return (
    <SiteLayout>
      <article className="site-sec" style={{ maxWidth: 780, margin: "0 auto" }}>
        <p className="site-p"><Link to="/feed">← All signals</Link></p>
        {item === undefined && <p className="site-p">Loading story…</p>}
        {item === null && (<><h1 className="site-h1" style={{ textAlign: "left" }}>Story not found</h1><p className="site-p">This story is no longer in the feed. <Link to="/feed">Browse the latest signals</Link>.</p></>)}
        {item && (
          <>
            <div className="site-eyebrow">{KIND[item.source_type] || item.source_type} · {fmt(item.published_at || item.fetched_at)}</div>
            <h1 className="site-h1" style={{ textAlign: "left", fontSize: "clamp(28px, 4vw, 44px)" }}>{item.title}</h1>
            <p className="site-p">{item.host ? `${item.host} · ` : ""}<a href={item.url} target="_blank" rel="noopener noreferrer">Read at source ↗</a></p>
            {item.description && <p className="site-p" style={{ fontSize: 17 }}>{item.description}</p>}
            <div style={{ marginTop: 24 }}>
              {!article && !artErr && <p className="site-p">Preparing the full article…</p>}
              {artErr && <p className="site-p">Full article unavailable: {artErr}</p>}
              {article && <Markdown text={article.markdown} skip={item.title} />}
              {article?.truncated && <p className="site-p">This source was too long to show in full. Open the original for the complete page.</p>}
            </div>
            <section className="site-card" style={{ marginTop: 32 }}>
              <h3>Sources &amp; attribution</h3>
              <p>Published {fmt(item.published_at || item.fetched_at)}{item.host ? ` by ${item.host}` : ""}. Source: <a href={article?.sourceUrl || item.url} target="_blank" rel="noopener noreferrer">{article?.sourceUrl || item.url}</a></p>
              <p>This story summarizes the reporting of the publisher named above and links to the original. All rights in the underlying reporting remain with that publisher.</p>
              <h3 style={{ marginTop: 20 }}>DMCA disclaimer</h3>
              <p>{DISCLOSURE_SHORT}</p>
            </section>
          </>
        )}
      </article>
    </SiteLayout>
  );
}
