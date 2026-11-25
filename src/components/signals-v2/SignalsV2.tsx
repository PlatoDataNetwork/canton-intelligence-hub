import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@/intel/intel";
import { inline, Markdown } from "@/components/site/IntelStoryContent";
import type { V2Article } from "@/lib/signals-v2.functions";
import { SourcesPanel } from "./SourcesPanel";
import { startFeedRefresh } from "@/lib/feed-refresh";
import "./signals-v2.css";

export type V2Search = { cat?: string | undefined; q?: string | undefined; v?: string | undefined; impact?: string | undefined; tab?: "sources" | undefined; sq?: string | undefined; sk?: "web" | "github" | undefined; page?: number | undefined };
const et = (d?: string | null) => d ? new Date(d).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) + " ET" : "Date not published";
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

function Card({ a, base, big }: { a: V2Article; base: string; big?: boolean }) {
  const lead = a.sources[0];
  return (
    <article className={"v2-card" + (big ? " big" : "")}>
      <div className="v2-card-top"><span className="v2-cat">{a.category}</span><span className={"v2-ver v-" + a.verification.split(" ")[0]!.toLowerCase()}>{a.verification}</span></div>
      <h3><Link to={`${base}/$slug` as "/signals-v2/$slug"} params={{ slug: a.slug }}>{a.title}</Link></h3>
      <p>{a.summary}</p>
      {a.entities.length > 0 && <div className="v2-ents">{a.entities.slice(0, 4).map((e) => <span key={e}>{e}</span>)}</div>}
      <footer><span>{lead?.name || (lead && host(lead.url))}</span><span>{et(a.published_at)}</span><span className={"v2-imp i-" + a.impact.toLowerCase()}>{a.impact} impact</span>{a.sources.length > 1 && <span>{a.sources.length} sources</span>}</footer>
    </article>
  );
}

export function SignalsV2List({ data, search, base }: { data: { items: V2Article[]; featured: V2Article[]; total: number; pages: number }; search: V2Search; base: "/signals-v2" | "/app/signals-v2" }) {
  const navigate = useNavigate();
  const router = useRouter();
  useEffect(() => startFeedRefresh(() => router.invalidate({ filter: (match) => match.pathname === base || match.pathname === base + "/" })), [router, base]);
  const [q, setQ] = useState(search.q ?? "");
  useEffect(() => setQ(search.q ?? ""), [search.q]);
  const go = (patch: V2Search) => navigate({ to: base, search: (s: V2Search) => ({ ...s, page: undefined, ...patch }) as never });
  const page = search.page ?? 1;
  return (
    <div className="v2">
      <div className="v2-eyebrow">Signals V2 · Infiniti</div>
      <h1>Canton Intelligence Feed</h1>
      <p className="v2-lede">Original analysis of verified Canton Network developments, each linked to the original publisher. Every source we watch is listed under Sources, with its website.</p>
      <nav className="v2-tabs" aria-label="Sections">
        <button className={!search.tab && !search.cat ? "on" : ""} onClick={() => go({ cat: undefined, tab: undefined })}>All intelligence</button>
        <button className={search.tab === "sources" ? "on" : ""} onClick={() => go({ tab: "sources" })}>Sources</button>
        {CATEGORIES.map((c) => <button key={c} className={!search.tab && search.cat === c ? "on" : ""} onClick={() => go({ cat: c, tab: undefined })}>{c}</button>)}
      </nav>
      {search.tab === "sources" ? <SourcesPanel search={search} base={base} /> : <>
      <div className="v2-box v2-bar">
        <form onSubmit={(e) => { e.preventDefault(); go({ q: q.trim() || undefined }); }}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search headlines, institutions, topics" aria-label="Search Signals" /></form>
        <select value={search.v ?? ""} onChange={(e) => go({ v: e.target.value || undefined })} aria-label="Verification"><option value="">Any verification</option><option>Official source</option><option>Corroborated</option><option>Single source</option></select>
        <select value={search.impact ?? ""} onChange={(e) => go({ impact: e.target.value || undefined })} aria-label="Impact"><option value="">Any impact</option><option>High</option><option>Medium</option><option>Low</option></select>
        <button className="v2-btn" onClick={() => navigate({ to: base, search: {} as never })}>Reset</button>
        <span className="v2-count">{data.total.toLocaleString()} signals</span>
      </div>
      {!search.cat && !search.q && page === 1 && data.featured.length > 0 && <section className="v2-box v2-featured"><h2>Featured intelligence</h2><p className="v2-sub">The most significant verified developments right now.</p><div>{data.featured.map((a) => <Card key={a.slug} a={a} base={base} big />)}</div></section>}
      {data.items.length ? <div className="v2-grid">{data.items.map((a) => <Card key={a.slug} a={a} base={base} />)}</div>
        : <div className="v2-box"><p className="v2-empty">No signals match yet. The engine checks official Canton and institutional sources every few minutes; new intelligence appears here as it is verified.</p></div>}
      {data.pages > 1 && <nav className="v2-pages">{Array.from({ length: Math.min(data.pages, 12) }, (_, i) => i + 1).map((n) => <button key={n} className={n === page ? "on" : ""} onClick={() => navigate({ to: base, search: (s: V2Search) => ({ ...s, page: n }) as never })}>{n}</button>)}</nav>}
      </>}
    </div>
  );
}

export function SignalV2Detail({ article: a, related, base }: { article: V2Article; related: { slug: string; title: string; published_at: string }[]; base: "/signals-v2" | "/app/signals-v2" }) {
  const lead = a.sources[0];
  return (
    <article className="v2 v2-detail">
      <Link to={base} className="v2-back">← Canton Intelligence Feed</Link>
      <div className="v2-card-top"><span className="v2-cat">{a.category}</span><span className={"v2-ver v-" + a.verification.split(" ")[0]!.toLowerCase()}>{a.verification}</span><span className={"v2-imp i-" + a.impact.toLowerCase()}>{a.impact} impact</span></div>
      <h1>{a.title}</h1>
      <p className="v2-stamp">Canton Signal Feed ({et(a.published_at)})</p>
      <p className="v2-lede">{inline(a.summary)}</p>
      <div className="v2-body"><Markdown text={a.body} skip={a.title} /></div>
      {a.entities.length > 0 && <section className="intel-meta-grid"><div className="wide"><span>Involved</span><div>{a.entities.map((e) => <span key={e} className="intel-chip">{e}</span>)}</div></div></section>}
      <section className="v2-box v2-timeline"><h2>Evidence timeline</h2><ol>{[...a.sources].sort((x, y) => String(x.published_at).localeCompare(String(y.published_at))).map((s) => <li key={s.url}><time>{et(s.published_at)}</time> <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name || host(s.url)}</a></li>)}</ol></section>
      <section className="intel-attr">
        <h3>Sources, Attribution &amp; Disclaimer</h3>
        <dl>
          <div><dt>Published</dt><dd className="strong">{et(a.published_at)}</dd></div>
          <div><dt>Source</dt><dd className="name">{lead?.name || "Source"}</dd></div>
          <div><dt>Publisher</dt><dd>{lead ? <a href={`https://${host(lead.url)}`} target="_blank" rel="noopener noreferrer">{host(lead.url)}</a> : "The publisher did not list a web address."}</dd></div>
          <div><dt>Verification</dt><dd>{a.verification}</dd></div>
          <div className="wide"><dt>Source page</dt><dd>{lead ? <a href={lead.url} target="_blank" rel="noopener noreferrer">{lead.url}</a> : "—"}</dd></div>
          {a.sources.length > 1 && <div className="wide"><dt>Cited sources</dt><dd>{a.sources.map((l, i) => <span key={l.url}>{i > 0 && " · "}<a href={l.url} target="_blank" rel="noopener noreferrer">{l.name || host(l.url)}</a></span>)}</dd></div>}
        </dl>
        <p className="dmca">Full attribution under the Digital Millennium Copyright Act (DMCA), 17 U.S.C. § 512: this signal is original analysis published by Canton Signals, owned and published by Infiniti Markets LLC. It draws on the reporting of the publishers named above, links to their original work, and reproduces no protected expression beyond brief factual reference and in-line attribution (“according to {lead?.name || "the publisher"}”). All rights in the underlying reporting remain with those publishers; nothing here implies endorsement by or affiliation with them. Rights holders may request correction, update or removal at <a href="mailto:Infiniiti@w3ai.io">Infiniiti@w3ai.io</a>.</p>
        <p className="dmca"><strong>Disclaimer:</strong> Independent analysis created with the assistance of AI. For information only; not investment, legal or tax advice. Canton Signals and Infiniti Markets LLC are independent and not affiliated with the Global Synchronizer Foundation or Digital Asset. Check the original sources before relying on any figure.</p>
      </section>
      {related.length > 0 && <section className="v2-related"><h2>Related intelligence</h2>{related.map((r) => <Link key={r.slug} to={`${base}/$slug` as "/signals-v2/$slug"} params={{ slug: r.slug }}>{r.title}</Link>)}</section>}
    </article>
  );
}
