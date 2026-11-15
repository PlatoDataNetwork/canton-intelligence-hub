import { printWithDisclosure } from "@/lib/disclosure";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewToggle } from "@/components/foundation/controls";
import { MobileFilterSheet } from "@/components/foundation/MobileFilterSheet";
import { num, snapshotQuery, type Doc, type Proj } from "./data";
import { ArticleReader, Meta, StaticHtml, focusAfterRender } from "./Research";
import { wpMarkdown } from "./wp-markdown";
import { Chip, Seg } from "./kit";
import "./redesign.css";

/* ---------------- Spotlight ---------------- */

type Spot = { id: string; pid: string; name: string; title: string; desc: string; file: string };
export const spotlightQuery = queryOptions({
  queryKey: ["spotlights-v2"],
  staleTime: 60 * 60_000,
  queryFn: async (): Promise<Spot[]> => { const r = await fetch("/canton/research/spotlights.json?v=2"); if (!r.ok) throw new Error("Could not load spotlights."); return r.json(); },
});
const spotCat = (P: Record<string, Proj>, s: Spot) => P[s.pid]?.categories?.[0] || "Other";
/** "Spotlight: 1A1z — Bridging…" -> "Bridging…" for the card headline; the full title stays on the reader. */
const headline = (s: Spot) => s.title.replace(/^Spotlight:\s*/, "").replace(new RegExp(`^${s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[—–-]\\s*`), "") || s.title;
const spotHref = (s: Spot) => ({ to: "/app/$" as const, params: { _splat: `research/${s.id}` } });
const PAGE = 24;

function Logo({ p, name }: { p?: Proj | undefined; name: string }) {
  const [bad, setBad] = useState(false);
  return p?.logo && !bad ? <img className="rd-sp-logo" src={p.logo} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="rd-sp-logo ph" aria-hidden>{name.slice(0, 2).toUpperCase()}</span>;
}

/** Editorial Spotlight index: first three profiles lead (existing order), then a filterable, paged grid/list. */
export function SpotlightIndex() {
  const spots = useSuspenseQuery(spotlightQuery).data;
  const { P } = useSuspenseQuery(snapshotQuery).data;
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [mode, setMode] = useState<"grid" | "list">("grid");
  const [limit, setLimit] = useState(PAGE), [sheet, setSheet] = useState(false);
  const cats = useMemo(() => { const m = new Map<string, number>(); spots.forEach((s) => m.set(spotCat(P, s), (m.get(spotCat(P, s)) ?? 0) + 1)); return [...m].sort((a, b) => a[0].localeCompare(b[0])); }, [spots, P]);
  const t = q.trim().toLowerCase();
  const list = spots.filter((s) => (!t || `${s.name} ${s.title} ${s.desc}`.toLowerCase().includes(t)) && (!cat || spotCat(P, s) === cat));
  useEffect(() => setLimit(PAGE), [t, cat]);
  const showLead = !t && !cat, [lead, ...rest] = list, side = showLead ? rest.slice(0, 2) : [], body = showLead ? rest.slice(2) : list;
  const catSelect = <label>Category<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories ({num(spots.length)})</option>{cats.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}</select></label>;
  return (
    <main className="rd rd-res rd-sp">
      <header className="rd-pagehead">
        <div><div className="rd-eyebrow">Signals · Company spotlights</div><h1>Canton Spotlight</h1><p>Every Canton ecosystem company, profiled.</p></div>
        <dl className="rd-headstats"><div><dt>Profiles</dt><dd>{num(spots.length)}</dd></div><div><dt>Categories</dt><dd>{num(cats.length)}</dd></div></dl>
      </header>
      {showLead && lead && (
        <section className="rd-lead" aria-label="Featured spotlights">
          <Link {...spotHref(lead)} className="rd-lead-main"><span className="rd-lead-tag">Spotlight</span><div className="rd-sp-id"><Logo p={P[lead.pid]} name={lead.name} /><span><b>{lead.name}</b><small>{spotCat(P, lead)}</small></span></div><h2>{headline(lead)}</h2><p>{lead.desc}</p><span className="rd-read">Read spotlight →</span></Link>
          <div className="rd-lead-side">{side.map((s) => <Link key={s.id} {...spotHref(s)} className="rd-lead-sub"><div className="rd-sp-id"><Logo p={P[s.pid]} name={s.name} /><span><b>{s.name}</b><small>{spotCat(P, s)}</small></span></div><h3>{headline(s)}</h3><p>{s.desc}</p></Link>)}</div>
        </section>
      )}
      <div className="rd-toolbar" role="search">
        <input className="rd-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies or topics" aria-label="Search companies or topics" />
        <div className="rd-toolbar-filters">{catSelect}</div>
        <Button variant="outline" className="rd-filterbtn sp-mobile-filter" onClick={() => setSheet(true)} aria-label={`Filters${cat ? ", 1 active" : ""}`}><SlidersHorizontal className="size-4" />Filters{cat ? <span className="rd-count">1</span> : null}</Button>
        <span className="rd-resultcount" aria-live="polite">{num(list.length)} results</span>
        <ViewToggle value={mode} onValueChange={setMode} />
      </div>
      <MobileFilterSheet open={sheet} onOpenChange={setSheet} title="Spotlight filters" description="Filter the existing company spotlights." trigger=".sp-mobile-filter">
        <div className="rd-sheet-chips" role="group" aria-label="Category">{[["", num(spots.length)] as [string, string | number], ...cats].map(([c, n]) => <button key={c || "all"} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c || "All"} <span>{n}</span></button>)}</div>
        <Button onClick={() => setSheet(false)}>Show {num(list.length)} spotlights</Button>
      </MobileFilterSheet>
      {cat && <div className="rd-active"><Chip tone="brand">{cat}</Chip><button type="button" onClick={() => setCat("")}>Clear filter</button></div>}
      {body.length ? (mode === "grid"
        ? <ul className="rd-agrid">{body.slice(0, limit).map((s) => <li key={s.id}><Link {...spotHref(s)} className="rd-acard rd-sp-card"><div className="rd-sp-id"><Logo p={P[s.pid]} name={s.name} /><span><b>{s.name}</b><small>{spotCat(P, s)}</small></span></div><h3>{headline(s)}</h3><p>{s.desc}</p><span className="rd-acard-f"><span>Infiniti Research</span><span className="rd-read">Read →</span></span></Link></li>)}</ul>
        : <ol className="rd-alist rd-sp-list">{body.slice(0, limit).map((s) => <li key={s.id}><Link {...spotHref(s)}><Logo p={P[s.pid]} name={s.name} /><span><b>{s.name} — {headline(s)}</b><small>{s.desc}</small></span><em>{spotCat(P, s)}</em><span className="rd-read">→</span></Link></li>)}</ol>)
        : <p className="rd-empty">Nothing matched. Try a shorter word or another category.</p>}
      {body.length > limit && <div className="rd-more"><span>Showing {num(limit)} of {num(body.length)}</span><Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Show {num(Math.min(PAGE, body.length - limit))} more</Button></div>}
    </main>
  );
}

/** Spotlight reader: the shared article layout plus company context from the registry snapshot. */
export function SpotlightArticle({ id }: { id: string }) {
  const spots = useSuspenseQuery(spotlightQuery).data;
  const { P } = useSuspenseQuery(snapshotQuery).data;
  const s = spots.find((x) => x.id === id && x.file);
  // The published date lives in the article's own byline; read it from the same cached HTML the reader loads.
  const html = useQuery({ queryKey: ["article", id], enabled: !!s, staleTime: 3600_000, queryFn: async () => { const r = await fetch(`/canton/${s!.file}?v=3`); if (!r.ok) throw new Error("The article could not be loaded."); return r.text(); } });
  const date = html.data?.match(/Published ([A-Z][a-z]+ \d{1,2}, \d{4})/)?.[1] ?? "";
  const toDoc = (x: Spot): Doc => ({ id: x.id, kind: "Spotlight", date: "", author: "Infiniti Research", title: x.title, desc: x.desc, file: x.file });
  const related = useMemo(() => s ? spots.filter((x) => x.id !== s.id && spotCat(P, x) === spotCat(P, s)).slice(0, 3).map(toDoc) : [], [spots, s, P]);
  const order = useMemo(() => spots.map(toDoc).reverse(), [spots]);
  if (!s) return <main className="rd"><h1>Spotlight not found</h1><p><Link to="/app/spotlight">Back to Spotlight</Link></p></main>;
  const p = P[s.pid], d = { ...toDoc(s), date };
  const aside = (
    <div className="rd-sp-context">
      <Logo p={p} name={s.name} />
      <div><b>{s.name}</b><span>{spotCat(P, s)}</span></div>
      <div className="rd-sp-ctx-links">
        {p && <Link to="/app/project/$id" params={{ id: s.pid }}>Company profile →</Link>}
        {p?.website && <a href={p.website} target="_blank" rel="noopener noreferrer">Website ↗</a>}
      </div>
    </div>
  );
  return <ArticleReader d={d} order={order} back={<Link to="/app/spotlight">Spotlight</Link>} related={related} relatedTitle="Related spotlights" relatedNote={`Other ${spotCat(P, s)} companies.`} aside={aside} crumb={s.name} pager={["← Previous", "Next →"]} />;
}

/* ---------------- Whitepapers ---------------- */

type Paper = { slug: string; pid: string; company: string; title: string; url: string; host: string; category?: string; desc: string; pdf?: string; text?: unknown };
export const libraryQuery = queryOptions({
  queryKey: ["whitepaper-library"],
  queryFn: async (): Promise<Paper[]> => {
    const res = await fetch("/canton/data/whitepaper-library.json?v=2");
    if (!res.ok) throw new Error("Could not load the white paper library.");
    const j = (await res.json()) as { items?: Paper[] };
    return (j.items ?? []).map(({ text, ...p }) => ({ ...p, text: text ? true : undefined }));
  },
  staleTime: 60 * 60_000,
});

/** Infiniti's own papers. Text, dates and meta mirror the previous reader verbatim. */
export const DOCS = {
  "canton-network-ecosystem-deep-dive": { src: "/canton/data/whitepaper.md", short: "Canton Deep Dive", kind: "Deep dive", date: "Nov 11, 2026", kicker: "Infiniti Signals · Community Intelligence Brief", title: "The Canton Network Ecosystem", subtitle: "A Deep Dive White Paper", prepared: "Prepared for the Canton Community Dashboard · November 2026", meta: ["Nov 11, 2026", "@Bryan", "14-page PDF"], pdfs: true, desc: "A deep dive white paper on the Canton Network, its participants and institutional tokenization — with full text and dark/light PDF editions." },
  "canton-index-protocol": { src: "/canton/data/cip-whitepaper.md?v=1", short: "CIP Whitepaper", kind: "Protocol", date: "Nov 13, 2026", kicker: "Canton Index Protocol · Whitepaper", title: "Canton Index Protocol (CIP)", subtitle: "Open Intelligence for the Canton Network", prepared: "Reference basket · token not issued · CC-BY-4.0", meta: ["Nov 13, 2026", "50% Canton Coin", "13 constituents"], pdfs: false, desc: "Design, mathematics and economics of CIP: a daily-rebalanced basket holding Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%." },
} as const;
type DocKey = keyof typeof DOCS;
const FEATURED: DocKey[] = ["canton-index-protocol", "canton-network-ecosystem-deep-dive"];
const pdfHref = (slug: string) => `/api/public/whitepaper-pdf?slug=${encodeURIComponent(slug)}`;
const fmt = (p: Paper) => (p.pdf ? "PDF" : "External");

function DocIcon({ type }: { type: string }) {
  return <span className={`rd-doc-ico t-${type.toLowerCase()}`} aria-hidden><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg><b>{type === "External" ? "WEB" : type}</b></span>;
}

function PaperAction({ p }: { p: Paper }) {
  return p.pdf
    ? <a className="rd-doc-act is-primary" href={pdfHref(p.slug)} target="_blank" rel="noopener" download>Download PDF ↓</a>
    : <a className="rd-doc-act" href={p.url} target="_blank" rel="noopener noreferrer">View original ↗</a>;
}

/** Document directory: Infiniti papers lead, then the company library with search, category/format filters, sorting and grid/list. */
export function WhitepapersIndex() {
  const papers = useSuspenseQuery(libraryQuery).data;
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [type, setType] = useState<"" | "PDF" | "External">("");
  const [sort, setSort] = useState<"default" | "company">("default"), [mode, setMode] = useState<"grid" | "list">("grid");
  const [flipped, setFlipped] = useState<string | null>(null), [sheet, setSheet] = useState(false);
  const cats = useMemo(() => [...new Set(papers.map((p) => p.category || "White paper"))].sort(), [papers]);
  const companies = useMemo(() => new Set(papers.map((p) => p.pid)).size, [papers]);
  const pdfs = papers.filter((p) => p.pdf).length, readable = papers.filter((p) => p.text || p.pdf).length;
  const t = q.trim().toLowerCase();
  const shown = useMemo(() => {
    const r = papers.filter((p) => (!cat || (p.category || "White paper") === cat) && (!type || fmt(p) === type) && (!t || `${p.company} ${p.title} ${p.desc} ${p.host}`.toLowerCase().includes(t)));
    return sort === "company" ? r.slice().sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title)) : r;
  }, [papers, cat, type, t, sort]);
  const active = (cat ? 1 : 0) + (type ? 1 : 0);
  const fields = <>
    <label>Category<select value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
    <label>Format<select value={type} onChange={(e) => setType(e.target.value as typeof type)}><option value="">All formats</option><option value="PDF">PDF ({pdfs})</option><option value="External">External ({papers.length - pdfs})</option></select></label>
    <label>Sort<select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="default">Library order</option><option value="company">Company A–Z</option></select></label>
  </>;
  return (
    <main className="rd rd-res rd-wp">
      <header className="rd-pagehead">
        <div><div className="rd-eyebrow">Signals · Document library</div><h1>Whitepapers</h1><p>Canton research plus {num(papers.length)} white papers from Canton and {num(companies - 1)} registry companies — {num(readable)} readable here.</p></div>
        <dl className="rd-headstats"><div><dt>Documents</dt><dd>{num(papers.length)}</dd></div><div><dt>PDF copies</dt><dd>{num(pdfs)}</dd></div><div><dt>Companies</dt><dd>{num(companies)}</dd></div></dl>
      </header>
      <section className="rd-wp-feat" aria-label="Infiniti Signals research papers">
        {FEATURED.map((k) => { const x = DOCS[k]; return (
          <article key={k} className="rd-wp-cover">
            <div className="rd-wp-sheet" aria-hidden><span>∞ Infiniti Signals</span><b>{x.title}</b><i /><i /><i /></div>
            <div className="rd-wp-cover-b">
              <div className="rd-artmeta"><Chip tone="brand">{x.kind}</Chip><time>{x.date}</time></div>
              <h2><Link to="/app/whitepapers/$slug" params={{ slug: k }}>{x.title}</Link></h2>
              <p>{x.desc}</p>
              <div className="rd-doc-acts">
                <Link className="rd-doc-act is-primary" to="/app/whitepapers/$slug" params={{ slug: k }}>Read →</Link>
                <Link className="rd-doc-act" to="/app/$" params={{ _splat: `whitepapers/${k}/deck` }}>View 15-slide deck →</Link>
              </div>
            </div>
          </article>
        ); })}
      </section>
      <h2 className="rd-sec-h">Canton and registry company white papers</h2>
      <div className="rd-toolbar" role="search">
        <input className="rd-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies or papers" aria-label="Search companies or papers" />
        <div className="rd-toolbar-filters">{fields}</div>
        <Button variant="outline" className="rd-filterbtn wp-mobile-filter" onClick={() => setSheet(true)} aria-label={`Filters${active ? `, ${active} active` : ""}`}><SlidersHorizontal className="size-4" />Filters{active ? <span className="rd-count">{active}</span> : null}</Button>
        <span className="rd-resultcount" aria-live="polite">{num(shown.length)} of {num(papers.length)}</span>
        <ViewToggle value={mode} onValueChange={setMode} />
      </div>
      <MobileFilterSheet open={sheet} onOpenChange={setSheet} title="Document filters" description="Filter the existing white paper library." trigger=".wp-mobile-filter">
        <div className="rd-sheet-fields">{fields}</div>
        <Button variant="outline" onClick={() => { setCat(""); setType(""); }}>Clear filters</Button>
        <Button onClick={() => setSheet(false)}>Show {num(shown.length)} documents</Button>
      </MobileFilterSheet>
      {!shown.length ? <p className="rd-empty">No documents match. Clear a filter or try a shorter word.</p> : mode === "grid" ? (
        <div className="pgrid rd-wp-grid">
          {shown.map((x) => {
            const flip = () => setFlipped((s) => (s === x.slug ? null : x.slug));
            return (
              <div key={x.slug} className={`pcard rd-doc${flipped === x.slug ? " flipped" : ""}`} tabIndex={0} role="button" aria-label={`${x.title} — show details`}
                onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) flip(); }}
                onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); flip(); } }}>
                <div className="pc-inner">
                  <div className="pc-face pc-front" inert={flipped === x.slug}>
                    <div className="rd-doc-top"><DocIcon type={fmt(x)} /><Chip tone="quiet">{x.category || "White paper"}</Chip></div>
                    <b className="rd-doc-t">{x.title}</b>
                    <span className="rd-doc-co">{x.company}</span>
                    <p className="pc-desc">{x.desc}</p>
                    <div className="rd-doc-foot"><span>{x.host}</span><span>Details ↻</span></div>
                  </div>
                  <div className="pc-face pc-back" inert={flipped !== x.slug}>
                    <b className="rd-doc-t">{x.title}</b>
                    <dl className="rd-doc-dl">
                      <div><dt>Company</dt><dd>{x.company}</dd></div>
                      <div><dt>Category</dt><dd>{x.category || "—"}</dd></div>
                      <div><dt>Format</dt><dd>{x.pdf ? "PDF · stored copy" : "External link"}</dd></div>
                      <div><dt>Source</dt><dd><a href={x.url} target="_blank" rel="noopener noreferrer">{x.host}</a></dd></div>
                    </dl>
                    <PaperAction p={x} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rd-tablewrap" tabIndex={0} role="region" aria-label="White papers">
          <table className="rd-table rd-wp-table">
            <thead><tr><th scope="col">Document</th><th scope="col">Company</th><th scope="col">Category</th><th scope="col">Source</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody>{shown.map((x) => <tr key={x.slug}><td><div className="rd-wp-row"><DocIcon type={fmt(x)} /><span><b>{x.title}</b><small>{x.desc}</small></span></div></td><td>{x.company}</td><td>{x.category || "White paper"}</td><td><a href={x.url} target="_blank" rel="noopener noreferrer">{x.host}</a></td><td><PaperAction p={x} /></td></tr>)}</tbody>
          </table>
        </div>
      )}
    </main>
  );
}

/** Infiniti white-paper reader: document header, sticky contents, full text, original PDFs/deck/print actions. */
export function WhitepaperReader({ slug }: { slug: string }) {
  const key: DocKey = slug in DOCS ? (slug as DocKey) : "canton-network-ecosystem-deep-dive";
  const D = DOCS[key];
  const md = useQuery({ queryKey: ["wp-md", key], staleTime: 3600_000, queryFn: async () => { const r = await fetch(D.src); if (!r.ok) throw new Error(`White-paper source returned HTTP ${r.status}`); return wpMarkdown(await r.text()); } });
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState("");
  useEffect(() => {
    const el = ref.current; if (!el || !md.data) return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: "-12% 0px -72% 0px" });
    el.querySelectorAll(".wp-section-heading").forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [md.data]);
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth") as ScrollBehavior;
  const other = FEATURED.filter((k) => k !== key);
  const heads = md.data?.headings ?? [];
  return (
    <main className="rd rd-article rd-wpr">
      <nav className="rd-crumbs" aria-label="Breadcrumb"><Link to="/app/whitepapers">Whitepapers</Link><span aria-hidden>/</span><span>{D.short}</span></nav>
      <header className="rd-wpr-h">
        <div className="rd-wpr-cover" aria-hidden><span className="notranslate" translate="no">∞ Infiniti <b>Signals</b></span><b>{D.title}</b><small>{D.subtitle}</small></div>
        <div className="rd-wpr-info">
          <div className="rd-eyebrow">{D.kicker}</div>
          <h1>{D.title}</h1>
          <p className="rd-art-dek">{D.subtitle}</p>
          <p className="rd-wpr-prep">{D.prepared}</p>
          <div className="rd-wpr-meta">{D.meta.map((m) => <span key={m}>{m}</span>)}{md.data?.sources ? <span>{md.data.sources} sources</span> : null}{heads.length ? <span>{heads.length} sections</span> : null}</div>
          <div className="rd-doc-acts">
            {D.pdfs && <><a className="rd-doc-act is-primary" href={pdfHref("canton-deep-dive-dark")} target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Dark.pdf">Download dark PDF ↓</a><a className="rd-doc-act" href={pdfHref("canton-deep-dive-light")} target="_blank" rel="noopener" download="Canton-Ecosystem-Whitepaper-Light.pdf">Download light PDF ↓</a></>}
            <Link className={`rd-doc-act${D.pdfs ? "" : " is-primary"}`} to="/app/$" params={{ _splat: `whitepapers/${key}/deck` }}>View 15-slide deck ⤢</Link>
            <button type="button" className="rd-doc-act" onClick={() => printWithDisclosure()}>Print / save</button>
          </div>
        </div>
      </header>
      <div className="rd-art-body">
        {heads.length > 0 && <aside className="rd-toc"><nav aria-label="White-paper contents"><b>Contents · {heads.length} sections</b><ol>{heads.map((h, i) => <li key={h.id}><a href={`#${h.id}`} aria-current={active === h.id ? "true" : undefined} onClick={(e) => { e.preventDefault(); setActive(h.id); document.getElementById(h.id)?.scrollIntoView({ behavior: smooth(), block: "start" }); focusAfterRender(h.id); }}><span className="rd-toc-n">{String(i + 1).padStart(2, "0")}</span>{h.title}</a></li>)}</ol></nav><p className="rd-toc-note">Research as of November 2026 · Infiniti Signals</p></aside>}
        <article className="rd-prose rd-wp-prose">
          {md.isError ? <div className="rd-empty"><p>The document could not be loaded. {(md.error as Error).message}</p><Button variant="outline" onClick={() => md.refetch()}>Try again</Button></div>
            : md.data ? <StaticHtml ref={ref} html={md.data.html} />
            : <div className="rd-skel" role="status" aria-label={`Opening the ${D.short}`}><i /><i /><i /><i /></div>}
          {md.data && <footer className="rd-wp-foot"><b className="notranslate" translate="no">Infiniti Signals</b><p>This brief is prepared by Infiniti Signals for the Canton Community Dashboard. It synthesizes publicly available data and reporting as of November 2026 and should not be construed as financial, investment, or legal advice. Figures cited from third-party and self-reported sources may be revised; see Sources for provenance.</p><button type="button" className="rd-doc-act" onClick={() => { (document.querySelector(".ci-main, .ci-scroll") as HTMLElement | null)?.scrollTo({ top: 0, behavior: smooth() }); window.scrollTo({ top: 0, behavior: smooth() }); }}>Back to top ↑</button></footer>}
        </article>
      </div>
      <section className="rd-related" aria-labelledby="rel-wp"><h2 id="rel-wp">More Infiniti papers</h2>
        <ul className="rd-agrid">{other.map((k) => <li key={k}><Link to="/app/whitepapers/$slug" params={{ slug: k }} className="rd-acard"><div className="rd-artmeta"><Chip tone="brand">{DOCS[k].kind}</Chip><time>{DOCS[k].date}</time></div><h3>{DOCS[k].title}</h3><p>{DOCS[k].desc}</p></Link></li>)}
          <li><Link to="/app/whitepapers" className="rd-acard"><Meta d={{ id: "", kind: "Library", date: "", author: "", title: "", desc: "", file: "" }} /><h3>Company white paper library</h3><p>White papers from Canton and registry companies, with stored PDF copies and original sources.</p></Link></li>
        </ul>
      </section>
    </main>
  );
}
