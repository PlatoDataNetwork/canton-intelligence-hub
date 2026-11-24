import { BriefingLoader } from "@/components/BriefingLoader";
import { GithubFacts } from "./GithubFacts";
import { Globe } from "lucide-react";
import type { ReactNode } from "react";
import { stripFeedPrefix, stripLeadFeedLine } from "@/lib/feed-stamp";

export type FeedSourceLink = { source?: string; url?: string };
export type FeedMeta = { source_name?: string | null; source_url?: string | null; source_links?: FeedSourceLink[] };
export type IntelItem = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; meta?: FeedMeta | null };

/** Original-publisher attribution: prefer the source Muse supplied, else the feed host. */
export function attributionOf(item: IntelItem) {
  const meta = item.meta ?? {};
  const links = (meta.source_links ?? []).filter((l): l is { source: string; url: string } => !!l?.url);
  const lead = links[0];
  const sourceName = meta.source_name || lead?.source || item.host || "Source";
  const sourceUrl = meta.source_url || lead?.url || null;
  let publisherHost = item.host;
  if (sourceUrl) { try { publisherHost = new URL(sourceUrl).host; } catch { /* keep host */ } }
  // Muse briefings with cited sources name the publisher itself, as cited, rather than its host.
  const publisherLabel = item.source_type === "muse" && links.length ? sourceName : publisherHost;
  return { sourceName, sourceUrl, publisherHost, publisherLabel, links };
}
export type IntelArticle = { markdown: string; sourceUrl?: string | undefined; author?: string | undefined; truncated?: boolean | undefined };
type Item = IntelItem;

export const KIND: Record<string, string> = { github: "GitHub", muse: "CANTON BRIEFING", search: "News", site: "Website" };
export const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

// Same topic rules and date stamp as the dashboard Signal Feed reader, so both pages match.
export function topicOf(i: Item) {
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
    if (m[1]) out.push(<a key={k++} href={m[2]} target="_blank" rel="nofollow noopener noreferrer">{m[1]}</a>);
    else if (m[3]) out.push(<strong key={k++}>{m[3]}</strong>);
    else {
      const raw = m[4] ?? "";
      const trail = raw.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
      const url = raw.slice(0, raw.length - trail.length);
      out.push(<a key={k++} href={url.startsWith("www.") ? `https://${url}` : url} target="_blank" rel="nofollow noopener noreferrer">{url}</a>);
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
  return `${dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: tz })} · ${dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz })}`;
};

export function Markdown({ text, skip }: { text: string; skip: string }) {
  // Group lines into headings, lists and paragraphs; single line breaks still separate blocks.
  type Block = { kind: "h2" | "h3" | "p"; text: string } | { kind: "ul" | "ol"; items: string[] };
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (/^(\*\*)?Original sources:/i.test(line)) continue;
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


/** Full story body plus topic, attribution and DMCA notice — shared by the story page and the Intelligence overlay. */
export function IntelStoryContent({ item, article, artErr, headingLevel = 1 }: { item: Item; article: IntelArticle | null; artErr: string; headingLevel?: 1 | 2 }) {
  const H = headingLevel === 1 ? "h1" : "h2";
  const attr = attributionOf(item);
  const srcHref = attr.sourceUrl || item.url;
  return (
    <>
      <div className="site-eyebrow-row">
        <div className="site-eyebrow">{KIND[item.source_type] || item.source_type}</div>
        {srcHref && <a className="site-eyebrow-src" href={srcHref} target="_blank" rel="nofollow noopener noreferrer"><Globe size={12} /> Source page</a>}
      </div>
      <H className="site-h1" style={{ textAlign: "left", fontSize: "clamp(28px, 4vw, 44px)" }}>{item.title}</H>
      <p className="site-p"><strong>Canton Signals. Infiniti Markets. {etStamp(item.published_at || item.fetched_at)}</strong></p>
      {stripFeedPrefix(item.description) && <p className="site-p" style={{ fontSize: 17 }}>{inline(stripFeedPrefix(item.description))}</p>}
      <div style={{ marginTop: 24 }}>
        {item.source_type === "github" ? <GithubFacts url={item.url} /> : <>
        {!article && !artErr && <BriefingLoader />}
        {artErr && <p className="site-p">Full article unavailable: {artErr}</p>}
        {article && <Markdown text={stripLeadFeedLine(article.markdown)} skip={item.title} />}
        {article?.truncated && <p className="site-p">This source was too long to show in full. Open the original for the complete page.</p>}
        </>}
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
          <div><dt>Publisher</dt><dd>{a.publisherHost ? <a href={a.sourceUrl || `https://${a.publisherHost}`} target="_blank" rel="nofollow noopener noreferrer">{a.publisherLabel}</a> : "The publisher did not list a web address."}</dd></div>
          <div className="wide"><dt>Source page</dt><dd>{a.sourceUrl || item.url ? <a href={a.sourceUrl || item.url} target="_blank" rel="nofollow noopener noreferrer">{a.sourceUrl || item.url}</a> : "The feed did not publish this signal's article address."}</dd></div>
          {a.links.length > 0 && <div className="wide"><dt>Cited sources</dt><dd>{a.links.map((l, i) => <span key={l.url}>{i > 0 && " · "}<a href={l.url} target="_blank" rel="nofollow noopener noreferrer">{l.source || l.url}</a></span>)}</dd></div>}
        </dl>
        ); })()}
        {item.source_type === "muse" && !attributionOf(item).sourceUrl && <p className="dmca">Original publisher article links were not supplied with this briefing.</p>}
        <p className="dmca">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this signal is published by Canton Signals, owned and published by Infiniti Markets LLC, and summarizes the reporting of the publishers named above, links to their original work where an address is supplied, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to {attributionOf(item).sourceName}”). All rights in the underlying reporting remain with the publishers listed; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p>
        <p className="dmca"><strong>Disclaimer:</strong> For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p>
      </section>
    </>
  );
}
