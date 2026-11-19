import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { feedSlug } from "@/lib/feed-slug";
import { SNAP, KIND, articleApi, fmt, stamp, topicOf, type Article, type Item } from "./shared";
import "./intel-app.css";

function inline(s: string): ReactNode[] {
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

function Markdown({ text, skip }: { text: string; skip: string }) {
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
    <div className="ai-body">
      {blocks.map((b, i) => {
        if (b.kind === "ul" || b.kind === "ol") { const L = b.kind; return <L key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</L>; }
        if (!("text" in b) || !b.text) return null;
        if (b.kind === "h2") return <h2 key={i}>{inline(b.text)}</h2>;
        if (b.kind === "h3") return <h3 key={i}>{inline(b.text)}</h3>;
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}

export function IntelStory({ slug, story, preloaded, resolved }: { slug: string; story: Item | null; preloaded: Article | null; resolved: boolean }) {
  const [item, setItem] = useState<Item | null | undefined>(story ?? undefined);
  const [article, setArticle] = useState<Article | null>(preloaded);
  const [artErr, setArtErr] = useState("");
  const navigate = useNavigate();
  useEffect(() => { if (item === null || artErr) navigate({ to: "/app/intelligence", replace: true }); }, [item, artErr, navigate]);
  useEffect(() => {
    let live = true;
    if (story) { setItem(story); return; }
    if (resolved) { setItem(null); return; }
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items as Item[]) || []).catch(() => [] as Item[])
      .then((a) => { if (live) setItem(a.find((i) => feedSlug(i.title || "") === slug) ?? null); });
    return () => { live = false; };
  }, [slug, story, resolved]);
  useEffect(() => {
    if (!item) return;
    if (preloaded && item.url === story?.url) { setArticle(preloaded); return; }
    let live = true;
    setArticle(null); setArtErr("");
    fetch(articleApi(), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: item.url }) })
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok || !d?.article?.markdown) throw new Error(d?.error || "The full article could not be retrieved."); return d.article as Article; })
      .then((a) => live && setArticle(a)).catch((e) => live && setArtErr(e.message));
    return () => { live = false; };
  }, [item]);


  const related = useMemo(() => {
    if (!item) return [] as Item[];
    const topic = topicOf(item);
    return SNAP.filter((i) => i.url !== item.url)
      .map((i) => ({ i, s: (topicOf(i) === topic ? 2 : 0) + (i.host && i.host === item.host ? 1 : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || String(b.i.published_at || b.i.fetched_at).localeCompare(String(a.i.published_at || a.i.fetched_at)))
      .slice(0, 6).map((x) => x.i);
  }, [item]);

  return (
    <div className="ai-story">
      <p className="ai-back"><Link to="/app/intelligence">← All intelligence</Link></p>
      {item === undefined && <div className="ai-skel" aria-busy="true">{[70, 100, 94, 60].map((w) => <i key={w} style={{ width: `${w}%` }} />)}</div>}
      {item && (
        <>
          <header className="ai-hero">
            <div className="ai-top">
              <div className="ai-main">
                <div className="ai-eyebrow">{KIND[item.source_type] || item.source_type} · {fmt(item.published_at || item.fetched_at)}</div>
                <h1 className="ai-title">{item.title}</h1>
                {item.description && <p className="ai-lede">{inline(item.description)}</p>}
              </div>
              <aside className="ai-glance" aria-label="At a glance">
                <h3>At a glance</h3>
                <dl>
                  <div><dt>Topic</dt><dd>{topicOf(item)}</dd></div>
                  <div><dt>Type</dt><dd>{KIND[item.source_type] || item.source_type}</dd></div>
                  <div><dt>Published</dt><dd>{stamp(item.published_at || item.fetched_at)}</dd></div>
                  <div><dt>Source</dt><dd>{item.host ? <a href={`https://${item.host}`} target="_blank" rel="noopener noreferrer">{item.host}</a> : "Source"}</dd></div>
                  <div><dt>Scope</dt><dd>Canton Network</dd></div>
                </dl>
              </aside>
            </div>
            <div className="ai-actions">
              <a className="ai-btn primary" href={item.url} target="_blank" rel="noopener noreferrer">Read at source ↗</a>
              <Link className="ai-btn" to="/app/intelligence">All intelligence</Link>
            </div>
          </header>
          <article className="ai-article">
            {!article && !artErr && <div className="ai-skel" aria-busy="true" aria-label="Loading article">{[100, 94, 97, 60].map((w) => <i key={w} style={{ width: `${w}%` }} />)}</div>}
            {article && <Markdown text={article.markdown} skip={item.title} />}
            {article?.truncated && <p className="ai-note">This source was too long to show in full. Open the original for the complete page.</p>}
          </article>
          {related.length > 0 && (
            <section className="ai-related" aria-label="Related intelligence">
              <h2>Related intelligence</h2>
              <div className="ai-rel-grid">
                {related.map((r) => (
                  <Link key={r.id} to="/app/intelligence/$slug" params={{ slug: feedSlug(r.title || "") }}>
                    <div className="ai-rel-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
                    <b>{r.title}</b>
                    {r.description && <p>{r.description}</p>}
                    <div className="ai-rel-foot"><span>Canton Signals</span><span>{fmt(r.published_at || r.fetched_at)}</span></div>
                  </Link>
                ))}
              </div>
            </section>
          )}
          <section className="intel-attr ai-attr">
            <h3>Sources &amp; attribution</h3>
            <dl>
              <div><dt>Published</dt><dd className="strong">{stamp(item.published_at || item.fetched_at)}</dd></div>
              <div><dt>Source</dt><dd className="name">{item.host || "Source"}</dd></div>
              <div className="wide"><dt>Source URL</dt><dd><a href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a></dd></div>
            </dl>
            <p className="dmca">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this article is an original report by Canton Intelligence that summarizes the reporting of the publishers named above, links to their original work, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to {item.host || "Source"}”). All rights in the underlying reporting remain with the publishers listed; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal through the contact address published at infiniti.w3ai.io.</p>
          </section>
        </>
      )}
    </div>
  );
}
