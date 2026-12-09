import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { fitClampedText } from "@/lib/fit-lines";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

type Paper = { slug: string; pid: string; company: string; title: string; url: string; host: string; category?: string; desc: string; pdf?: string; text?: unknown };

const FEATURED = [
  { slug: "canton-index-protocol", kind: "Protocol", date: "Nov 19, 2026", title: "Canton Index Protocol (CIPX)", desc: "Design, mathematics and economics of CIPX: a daily-rebalanced basket holding Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%.", tags: ["Canton", "Infiniti", "Protocol", "Data", "AI"] },
  { slug: "canton-network-ecosystem-deep-dive", kind: "Infiniti Deep dive", date: "Nov 11, 2026", title: "The Canton Network Ecosystem", desc: "A deep dive white paper on the Canton Network, its participants and institutional tokenization — with full text and dark/light PDF editions.", tags: ["Canton", "Infiniti", "Protocol", "Data", "AI"] },
  { slug: "canton-issued-carbon-credits", kind: "Infiniti Deep dive", date: "Nov 16, 2026", title: "Canton Issued Carbon Credits", desc: "The carbon credit market opportunity and Canton's approach to the evolving infrastructure for high-value markets like carbon credits.", tags: ["Canton", "Infiniti", "Protocol", "Data", "AI"] },
];

const libraryQuery = queryOptions({
  queryKey: ["whitepaper-library"],
  queryFn: async (): Promise<Paper[]> => {
    const res = await fetch("/canton/data/whitepaper-library.json?v=2");
    if (!res.ok) throw new Error("Could not load the white paper library.");
    const j = (await res.json()) as { items?: Paper[] };
    return (j.items ?? []).map(({ text, ...p }) => ({ ...p, text: text ? true : undefined }));
  },
  staleTime: 60 * 60_000,
});

export const Route = createFileRoute("/_dashboard/whitepapers/")({
  head: () => ({
    meta: [
      { title: "Canton Network Whitepapers Library — Canton Signals" },
      { name: "description", content: "Canton research and white papers from Canton and registry companies, collected in one library with full text, summaries and original sources." },
      { property: "og:title", content: "Whitepapers — Canton Signals" },
      { property: "og:description", content: "Canton research and white papers from Canton and registry companies, with PDF downloads and original sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
  }),
  // The library is a same-origin static file, so it is loaded in the browser.
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryQuery),
  component: WhitepapersPage,
  errorComponent: ({ error }) => <main><h1>Whitepapers</h1><p className="lede">{error instanceof Error ? error.message : "Could not load white papers."}</p></main>,
  notFoundComponent: () => <main><h1>Whitepapers</h1><p className="lede">Not found.</p></main>,
});

const PAGE = 12;

// Card summaries are shown on three lines only, so cut them to a length that
// always fits and close them with a full stop instead of a clipped "…".
const SUMMAX = 110;
function summary(s: string) {
  const t = (s || "").replace(/\s+/g, " ").trim();
  if (t.length <= SUMMAX) return t.endsWith(".") ? t : t + ".";
  let cut = t.slice(0, SUMMAX);
  const sp = cut.lastIndexOf(" ");
  if (sp > SUMMAX * 0.6) cut = cut.slice(0, sp);
  return cut.replace(/[\s.,;:…\-–—()]+$/, "") + ".";
}



function WhitepapersPage() {
  const { data: papers } = useSuspenseQuery(libraryQuery);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [src, setSrc] = useState("");
  const [sort, setSort] = useState("az");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  useEffect(() => { const v = localStorage.getItem("ci-whitepapers-view"); if (v === "list" || v === "grid") setView(v); }, []);
  const pick = (v: "grid" | "list") => { setView(v); localStorage.setItem("ci-whitepapers-view", v); };

  const cats = useMemo(() => [...new Set(papers.map((p) => p.category || "White paper"))].sort(), [papers]);
  const srcs = useMemo(() => [...new Set(papers.map((p) => p.company))].sort(), [papers]);
  const companies = useMemo(() => new Set(papers.map((p) => p.pid)).size, [papers]);
  const readable = papers.filter((p) => p.text || p.pdf).length;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = papers.filter((p) => {
      if (t && !`${p.company} ${p.title} ${p.desc} ${p.host}`.toLowerCase().includes(t)) return false;
      if (cat && (p.category || "White paper") !== cat) return false;
      if (src && p.company !== src) return false;
      return true;
    });
    if (sort === "za") out.sort((a, b) => b.title.localeCompare(a.title));
    else if (sort === "co") out.sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title));
    else out.sort((a, b) => a.title.localeCompare(b.title));
    return out;
  }, [papers, q, cat, src, sort]);
  useEffect(() => setPage(1), [q, cat, src, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const slice = shown.slice((page - 1) * PAGE, page * PAGE);

  // Feed cards are narrow, so the CSS clamp would slice titles and summaries
  // mid-word. Trim each one to the last whole word that still fits its lines.
  const gridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const run = () => {
      fitClampedText(el, ".ra-feed .ra-body h2", 2);
      fitClampedText(el, ".ra-feed .ra-body p", 3);
    };
    const raf = requestAnimationFrame(run);
    const timer = setTimeout(run, 400);
    if (document.fonts?.ready) void document.fonts.ready.then(run).catch(() => {});
    window.addEventListener("resize", run);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      window.removeEventListener("resize", run);
    };
  }, [view, slice]);

  return (
    <main className="ra">
      <PageHeader as="header" className="page-head-inset" eyebrow="Canton Signals · Library" primary="Canton Whitepapers." secondary="Read them in one place." lede={`Canton research plus ${papers.length.toLocaleString()} white papers from Canton and ${(companies - 1).toLocaleString()} registry companies — ${readable.toLocaleString()} readable here.`} />
      <div className="ra-head"><span>Whitepapers</span></div>
      <div className="ra-bar">
        <label className="ra-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies or papers..." aria-label="Search companies or papers" />
        </label>
        <KitSelect value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All Categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</KitSelect>
        <KitSelect value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Company"><option value="">All Companies</option>{srcs.map((c) => <option key={c}>{c}</option>)}</KitSelect>
        <KitSelect value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="az">A–Z</option><option value="za">Z–A</option><option value="co">By Company</option></KitSelect>
        <div className="ra-views" role="group" aria-label="Layout">
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => pick("grid")} aria-label="Grid view" aria-pressed={view === "grid"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          </button>
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => pick("list")} aria-label="List view" aria-pressed={view === "list"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
          </button>
        </div>
      </div>
      <div className="ra-grid wp3" style={{ marginBottom: 34 }}>
        {FEATURED.map((x) => (
          <div key={x.slug} className="pcard static featured">
            <div className="pc-inner">
              <div className="pc-face pc-front">
                <div className="pc-id"><b>{x.title}</b><span>Infiniti Signals</span></div>
                <p className="pc-desc">{summary(x.desc)}</p>
                <div className="pc-tags">{[x.kind, ...x.tags].map((t) => <span className="pill" key={t}>{t}</span>)}</div>
                <div className="pc-foot"><span>{x.date}</span> <Link to="/$" params={{ _splat: `whitepapers/${x.slug}/deck` }}>Whitepaper ⤢</Link></div>
                <Link className="pc-open" to="/$" params={{ _splat: `whitepapers/${x.slug}` }}>Discover the Whitepaper →</Link>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div ref={gridRef} className={view === "grid" ? "ra-grid ra-feed-grid ra-feed-grid-4" : "ra-list"}>
        {slice.map((x) => {
          const href = x.pdf ? `/api/public/whitepaper-pdf?slug=${encodeURIComponent(x.slug)}` : x.url;
          return (
            <a key={x.slug} className="ra-card ra-feed" href={href} target="_blank" rel={x.pdf ? "noopener" : "noopener noreferrer"} {...(x.pdf ? { download: true } : {})}>
              <div className="ra-body">
                <div className="ra-meta"><span>{x.host}</span><span>{x.category && x.category !== "Other" ? x.category : "Whitepaper"}</span></div>
                <h2>{x.title}</h2>
                <p>{x.desc}</p>
                <div className="ra-meta ra-foot"><span>Canton Signals</span><span>{x.company}</span></div>
              </div>
            </a>
          );
        })}
      </div>
      {!shown.length && <p className="ra-lede">Nothing matched. Try a shorter word or clear a filter.</p>}
      {pages > 1 && (
        <nav className="ra-pages" aria-label="Pages">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Prev</button>
          {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2).map((n, i, a) => <span key={n} style={{ display: "contents" }}>{i > 0 && n - (a[i - 1] ?? n) > 1 && <span className="ra-gap">…</span>}<button type="button" key={n} className={n === page ? "on" : ""} onClick={() => setPage(n)}>{n}</button></span>)}
          <button type="button" disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </main>
  );
}
