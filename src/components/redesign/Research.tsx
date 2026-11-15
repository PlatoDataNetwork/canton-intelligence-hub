import { forwardRef, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ViewToggle } from "@/components/foundation/controls";
import { docTime, num, snapshotQuery, type Doc } from "./data";
import { Chip, Seg } from "./kit";
import "./redesign.css";

const words = (d: Doc) => (d.wordCount ? Number(d.wordCount) : null);
const mins = (d: Doc) => { const w = words(d); return w ? Math.max(1, Math.round(w / 230)) : null; };
export const href = (d: Doc) => ({ to: "/app/$" as const, params: { _splat: `research/${d.id}` } });
/** Move keyboard focus to a heading once React has finished re-rendering the reader (the heading node may be replaced). */
/** Static article HTML, memoised so re-renders (active-section tracking) never replace the nodes and drop keyboard focus. */
export const StaticHtml = memo(forwardRef<HTMLDivElement, { html: string }>(function StaticHtml({ html }, ref) { return <div ref={ref} dangerouslySetInnerHTML={{ __html: html }} />; }));
export const focusAfterRender = (id: string) => requestAnimationFrame(() => setTimeout(() => document.getElementById(id)?.focus({ preventScroll: true }), 0));
export const Meta = ({ d }: { d: Doc }) => <div className="rd-artmeta"><Chip tone="brand">{d.kind}</Chip>{d.date && <time>{d.date}</time>}{mins(d) && <span>{mins(d)} min read</span>}</div>;

/** Editorial research index: featured lead, secondary leads, then a searchable grid/list. Order is newest first. */
export function ResearchIndex() {
  const { docs, coreCount } = useSuspenseQuery(snapshotQuery).data;
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"new" | "old">("new");
  const [mode, setMode] = useState<"grid" | "list">("grid");
  // Same newest-first order as before: library reversed ahead of the core set.
  const ordered = useMemo(() => [...docs.slice(coreCount).reverse(), ...docs.slice(0, coreCount)], [docs, coreCount]);
  const list = useMemo(() => { const t = q.trim().toLowerCase(); const r = ordered.filter((d) => !t || `${d.title} ${d.desc} ${d.kind}`.toLowerCase().includes(t)); return sort === "new" ? r : r.slice().reverse(); }, [ordered, q, sort]);
  const showLead = !q && sort === "new";
  const [lead, ...rest] = list, side = showLead ? rest.slice(0, 2) : [], body = showLead ? rest.slice(2) : list;
  return (
    <main className="rd rd-res">
      <header className="rd-pagehead">
        <div><div className="rd-eyebrow">Signals · Infiniti Research</div><h1>Research</h1><p>Published long-form research on the Canton Network and institutional tokenization.</p></div>
        <dl className="rd-headstats"><div><dt>Articles</dt><dd>{num(ordered.length)}</dd></div><div><dt>Latest</dt><dd className="sm">{ordered[0]?.date}</dd></div></dl>
      </header>
      {showLead && lead && (
        <section className="rd-lead" aria-label="Latest research">
          <Link {...href(lead)} className="rd-lead-main"><span className="rd-lead-tag">Latest</span><Meta d={lead} /><h2>{lead.title}</h2><p>{lead.desc}</p><span className="rd-read">Read article →</span></Link>
          <div className="rd-lead-side">{side.map((d) => <Link key={d.id} {...href(d)} className="rd-lead-sub"><Meta d={d} /><h3>{d.title}</h3><p>{d.desc}</p></Link>)}</div>
        </section>
      )}
      <div className="rd-toolbar" role="search">
        <input className="rd-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search research" aria-label="Search research" />
        <Seg label="Sort order" value={sort} onChange={setSort} options={[["new", "Newest"], ["old", "Oldest"]]} />
        <span className="rd-resultcount" aria-live="polite">{num(list.length)} results</span>
        <ViewToggle value={mode} onValueChange={setMode} />
      </div>
      {body.length ? (mode === "grid"
        ? <ul className="rd-agrid">{body.map((d) => <li key={d.id}><Link {...href(d)} className="rd-acard"><Meta d={d} /><h3>{d.title}</h3><p>{d.desc}</p><span className="rd-acard-f"><span>{d.author}</span><span className="rd-read">Read →</span></span></Link></li>)}</ul>
        : <ol className="rd-alist">{body.map((d) => <li key={d.id}><Link {...href(d)}>{d.date && <time>{d.date}</time>}<span><b>{d.title}</b><small>{d.desc}</small></span><em>{mins(d) ? `${mins(d)} min` : ""}</em><span className="rd-read">→</span></Link></li>)}</ol>)
        : <p className="rd-empty">Nothing matched. Try a shorter word.</p>}
    </main>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/&[^;]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

/** Article reader: original HTML untouched apart from heading anchors and external-link targets. */
export function ResearchArticle({ id }: { id: string }) {
  const { docs } = useSuspenseQuery(snapshotQuery).data;
  const d = docs.find((x) => x.id === id && x.file);
  const related = useMemo(() => d ? docs.filter((x) => x.id !== d.id && x.kind === d.kind).sort((a, b) => Math.abs(docTime(a) - docTime(d)) - Math.abs(docTime(b) - docTime(d))).slice(0, 3) : [], [docs, d]);
  const order = useMemo(() => docs.slice().sort((a, b) => docTime(b) - docTime(a)), [docs]);
  if (!d) return <main className="rd"><h1>Article not found</h1><p><Link to="/app/research">Back to Research</Link></p></main>;
  return <ArticleReader d={d} order={order} back={<Link to="/app/research">Research</Link>} related={related} relatedNote={`Closest in publication date within ${d.kind.toLowerCase()}s.`} />;
}

/** Shared long-form reader used by Research and Spotlight. `order` drives older/newer paging; `aside` adds context below the byline. */
export function ArticleReader({ d, order, back, related, relatedTitle = "Related research", relatedNote, aside, crumb, pager = ["← Older", "Newer →"] }: { d: Doc; crumb?: string; order: Doc[]; back: ReactNode; related: Doc[]; relatedTitle?: string; relatedNote?: string; aside?: ReactNode; pager?: [string, string] }) {
  const id = d.id;
  const html = useQuery({ queryKey: ["article", id], staleTime: 3600_000, queryFn: async () => { const r = await fetch(`/canton/${d.file}?v=3`); if (!r.ok) throw new Error("The article could not be loaded."); return r.text(); } });
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("");
  const [progress, setProgress] = useState(0);
  // Prepare the original HTML once: heading anchors, external-link targets and citation markers. Text is untouched.
  const art = useMemo(() => {
    if (!html.data || typeof DOMParser === "undefined") return null;
    const doc = new DOMParser().parseFromString(`<div>${html.data}</div>`, "text/html"), root = doc.body.firstElementChild as HTMLElement;
    const hs = [...root.querySelectorAll("h2")];
    hs.forEach((h) => { h.id ||= slug(h.textContent || ""); h.setAttribute("tabindex", "-1"); });
    root.querySelectorAll('a[href^="http"]').forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
    let cites = 0; root.querySelectorAll("a").forEach((a) => { if (/^\[\d+\]$/.test(a.textContent || "")) { a.classList.add("rd-cite"); cites++; } });
    return { html: root.innerHTML, toc: hs.map((h) => [h.id, h.textContent || ""] as [string, string]), cites };
  }, [html.data]);
  const toc = art?.toc ?? [], cites = art?.cites ?? 0;
  useEffect(() => {
    const el = ref.current; if (!el || !art) return;
    const io = new IntersectionObserver((es) => { const v = es.find((e) => e.isIntersecting); if (v) setActive(v.target.id); }, { rootMargin: "-100px 0px -70% 0px" });
    el.querySelectorAll("h2").forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [art]);
  useEffect(() => {
    const sc = document.querySelector(".ci-main, .ci-scroll") as HTMLElement | null;
    const target: HTMLElement | Window = sc && sc.scrollHeight > sc.clientHeight ? sc : window;
    const on = () => { const el = ref.current; if (!el) return; const r = el.getBoundingClientRect(); setProgress(Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight * 0.6)))); };
    target.addEventListener("scroll", on, { passive: true }); return () => target.removeEventListener("scroll", on);
  }, []);
  const k = order.findIndex((x) => x.id === d.id);
  const prev = order[k + 1], next = order[k - 1];
  return (
    <main className="rd rd-article">
      <div className="rd-progress" aria-hidden><i style={{ transform: `scaleX(${progress})` }} /></div>
      <nav className="rd-crumbs" aria-label="Breadcrumb">{back}<span aria-hidden>/</span><span>{crumb ?? d.kind}</span></nav>
      <header className="rd-art-h">
        <Meta d={d} />
        <h1>{d.title}</h1>
        <p className="rd-art-dek">{d.desc}</p>
        <div className="rd-byline"><span className="rd-ava ph" aria-hidden>IR</span><div><b>{d.author}</b><span>{d.date ? `Published ${d.date}` : "Infiniti Research"}{words(d) ? ` · ${num(words(d)!)} words` : ""}{cites ? ` · ${cites} citations` : ""}</span></div></div>
        {aside}
      </header>
      <div className="rd-art-body">
        {toc.length >= 3 && <aside className="rd-toc"><nav aria-label="On this page"><b>On this page</b><ol>{toc.map(([hid, t]) => <li key={hid}><a href={`#${hid}`} aria-current={active === hid ? "true" : undefined} onClick={(e) => { e.preventDefault(); setActive(hid); document.getElementById(hid)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); focusAfterRender(hid); }}>{t}</a></li>)}</ol></nav></aside>}
        <article className="rd-prose">
          {html.isError ? <p className="rd-empty">The article could not be loaded. Refresh to try again.</p> : art ? <StaticHtml ref={ref} html={art.html} /> : <div className="rd-skel" role="status" aria-label="Loading article"><i /><i /><i /><i /></div>}
        </article>
      </div>
      <nav className="rd-pager" aria-label="More articles">
        {prev ? <Link {...href(prev)}><span>{pager[0]}</span><b>{prev.title}</b></Link> : <span />}
        {next ? <Link {...href(next)} className="r"><span>{pager[1]}</span><b>{next.title}</b></Link> : <span />}
      </nav>
      {related.length > 0 && <section className="rd-related" aria-labelledby="rel-h"><h2 id="rel-h">{relatedTitle}</h2>{relatedNote && <p>{relatedNote}</p>}<ul className="rd-agrid">{related.map((x) => <li key={x.id}><Link {...href(x)} className="rd-acard"><Meta d={x} /><h3>{x.title}</h3><p>{x.desc}</p></Link></li>)}</ul></section>}
    </main>
  );
}
