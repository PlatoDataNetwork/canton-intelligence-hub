import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { feedSlug } from "@/lib/feed-slug";
import { stripFeedPrefix, stripLeadFeedLine } from "@/lib/feed-stamp";
import { SNAP, KIND, articleApi, fmt, stamp, topicOf, type Article, type Item } from "./shared";
import { attributionOf } from "@/components/site/IntelStoryContent";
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

const etStamp = (d: string | null) => {
  if (!d) return "Date unavailable";
  const dt = new Date(d), tz = "America/New_York";
  return `${dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: tz })} · ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })} ET`;
};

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
    <div className="site ai-site">
      <div className={item ? "intel-story-layout site-sec" : "site-sec"}>
      <article>
        <p className="site-p" style={{ marginBottom: 28 }}><Link to="/app/intelligence">← All intelligence</Link></p>
        {item === undefined && <p className="site-p">Loading signal…</p>}
        {item && (
          <>
            <div className="site-eyebrow">{KIND[item.source_type] || item.source_type}</div>
            <h1 className="site-h1" style={{ textAlign: "left", fontSize: "clamp(28px, 4vw, 44px)" }}>{item.title}</h1>
            <p className="site-p">Canton Signal Feed ({etStamp(item.published_at || item.fetched_at)})</p>
            {stripFeedPrefix(item.description) && <p className="site-p" style={{ fontSize: 17 }}>{inline(stripFeedPrefix(item.description))}</p>}
            <div style={{ marginTop: 24 }}>
              {!article && !artErr && <div aria-busy="true" aria-label="Loading article" style={{ display: "grid", gap: 12 }}>{[100, 94, 97, 60].map((w) => <i key={w} style={{ display: "block", height: 12, width: `${w}%`, borderRadius: 6, background: "var(--s-line)", opacity: 0.5 }} />)}</div>}
              {article && <Markdown text={stripLeadFeedLine(article.markdown)} skip={item.title} />}
              {article?.truncated && <p className="site-p">This source was too long to show in full. Open the original for the complete page.</p>}
            </div>
            <section className="intel-meta-grid">
              <div><span>Topic</span><b>{topicOf(item)}</b></div>
              <div><span>Provenance</span><b>Live web scan, matched against the project registry</b></div>
              <div className="wide"><span>Scope</span><div><span className="intel-chip">Canton Network</span></div></div>
            </section>
            <section className="intel-attr">
              <h3>Sources, Attribution &amp; Disclaimer</h3>
              {(() => { const a = attributionOf(item); return (
              <dl>
                <div><dt>Published</dt><dd className="strong">{stamp(item.published_at || item.fetched_at)}</dd></div>
                <div><dt>Source</dt><dd className="name">{a.sourceName}</dd></div>
                <div><dt>Publisher</dt><dd>{a.publisherHost ? <a href={a.sourceUrl || `https://${a.publisherHost}`} target="_blank" rel="noopener noreferrer">{a.publisherLabel}</a> : "The publisher did not list a web address."}</dd></div>
                <div className="wide"><dt>Source page</dt><dd><a href={a.sourceUrl || item.url} target="_blank" rel="noopener noreferrer">{a.sourceUrl || item.url}</a></dd></div>
                {a.links.length > 0 && <div className="wide"><dt>Cited sources</dt><dd>{a.links.map((l, i) => <span key={l.url}>{i > 0 && " · "}<a href={l.url} target="_blank" rel="noopener noreferrer">{l.source || l.url}</a></span>)}</dd></div>}
              </dl>
              ); })()}
              {item.source_type === "muse" && !attributionOf(item).sourceUrl && <p className="dmca">Original publisher article links were not supplied with this briefing.</p>}
              <p className="dmca">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this signal is published by Canton Signals, owned and published by Infiniti Markets LLC, and summarizes the reporting of the publishers named above, links to their original work where an address is supplied, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to {attributionOf(item).sourceName}”). All rights in the underlying reporting remain with the publishers listed; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p>
              <p className="dmca"><strong>Disclaimer:</strong> For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p>
            </section>
          </>
        )}
      </article>
      {item && related.length > 0 && (
        <aside className="intel-related" aria-label="Related intelligence">
          <h2>Related intelligence</h2>
          {related.map((r) => (
            <Link key={r.id} to="/app/intelligence/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
              <div className="irc-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
              <b>{r.title}</b>
              {r.description && <p>{r.description}</p>}
              <div className="irc-foot"><span>Canton Signals</span><span>{fmt(r.published_at || r.fetched_at)}</span></div>
            </Link>
          ))}
        </aside>
      )}
      </div>
    </div>
  );
}
