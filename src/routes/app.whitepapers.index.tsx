import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";

type Paper = { slug: string; pid: string; company: string; title: string; url: string; host: string; category?: string; desc: string; pdf?: string; text?: unknown };

const FEATURED = [
  { slug: "canton-index-protocol", kind: "Protocol", date: "Nov 13, 2026", title: "Canton Index Protocol (CIP)", desc: "Design, mathematics and economics of CIP: a daily-rebalanced basket holding Canton Coin at 50% and screened Canton ecosystem tokens at the other 50%." },
  { slug: "canton-network-ecosystem-deep-dive", kind: "Deep dive", date: "Nov 11, 2026", title: "The Canton Network Ecosystem", desc: "A deep dive white paper on the Canton Network, its participants and institutional tokenization — with full text and dark/light PDF editions." },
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

export const Route = createFileRoute("/app/whitepapers/")({
  head: () => ({
    meta: [
      { title: "Whitepapers — Canton Open Intelligence" },
      { name: "description", content: "Canton research and white papers from Canton and registry companies, with PDF downloads and original sources." },
      { property: "og:title", content: "Whitepapers — Canton Open Intelligence" },
      { property: "og:description", content: "Canton research and white papers from Canton and registry companies, with PDF downloads and original sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // The library is a same-origin static file, so it is loaded in the browser.
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryQuery),
  component: WhitepapersPage,
  errorComponent: ({ error }) => <main><h1>Whitepapers</h1><p className="lede">{error instanceof Error ? error.message : "Could not load white papers."}</p></main>,
  notFoundComponent: () => <main><h1>Whitepapers</h1><p className="lede">Not found.</p></main>,
});

function WhitepapersPage() {
  const { data: papers } = useSuspenseQuery(libraryQuery);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [flipped, setFlipped] = useState<string | null>(null);
  const cats = useMemo(() => [...new Set(papers.map((p) => p.category || "White paper"))].sort(), [papers]);
  const companies = useMemo(() => new Set(papers.map((p) => p.pid)).size, [papers]);
  const readable = papers.filter((p) => p.text || p.pdf).length;
  const shown = papers.filter((p) => (!cat || (p.category || "White paper") === cat) && (!q || `${p.company} ${p.title} ${p.desc} ${p.host}`.toLowerCase().includes(q.toLowerCase())));

  return (
    <main>
      <div className="eyebrow">Signals</div>
      <h1>Whitepapers</h1>
      <p className="lede">Canton research plus {papers.length.toLocaleString()} white papers from Canton and {(companies - 1).toLocaleString()} registry companies — {readable.toLocaleString()} readable here.</p>
      <div className="rs-grid">
        {FEATURED.map((x) => (
          <div key={x.slug} className="rs-card">
            <span className="rs-kind">{x.kind} · {x.date}</span>
            <h2>{x.title}</h2>
            <p>{x.desc}</p>
            <span className="rs-links">
              <Link className="rs-read" to="/app/$" params={{ _splat: `whitepapers/${x.slug}` }}>Read →</Link>
              <Link className="rs-read" to="/app/$" params={{ _splat: `whitepapers/${x.slug}/deck` }}>View 15-slide deck →</Link>
            </span>
          </div>
        ))}
      </div>
      <h2 style={{ margin: "0 0 10px" }}>Canton and registry company white papers</h2>
      <div className="ci-filter">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies or papers" aria-label="Search companies or papers" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="pill">{shown.length} of {papers.length}</span>
      </div>
      <div className="pgrid">
        {shown.map((x) => {
          const flip = () => setFlipped((s) => (s === x.slug ? null : x.slug));
          return (
            <div key={x.slug} className={`pcard${flipped === x.slug ? " flipped" : ""}`} tabIndex={0} role="button" aria-label={`${x.title} — show details`}
              onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) flip(); }}
              onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); flip(); } }}>
              <div className="pc-inner">
                <div className="pc-face pc-front">
                  <div className="pc-id"><b>{x.title}</b><span>{x.company}</span></div>
                  <p className="pc-desc">{x.desc}</p>
                  <div className="pc-tags"><span className="pill">{x.category || "White paper"}</span> <span className="pill">{x.pdf ? "PDF" : "External"}</span></div>
                  <div className="pc-foot"><span>{x.host}</span><span>Tap for details ↻</span></div>
                </div>
                <div className="pc-face pc-back">
                  <div className="pc-id"><b>{x.title}</b><span>{x.company}</span></div>
                  <div className="pc-more">
                    <div><span>Company</span><b>{x.company}</b></div>
                    <div><span>Category</span><b>{x.category || "—"}</b></div>
                    <div><span>Source</span><b><a href={x.url} target="_blank" rel="noopener noreferrer">{x.host}</a></b></div>
                  </div>
                  {x.pdf
                    ? <a className="pc-open" href={`/api/public/whitepaper-pdf?slug=${encodeURIComponent(x.slug)}`} target="_blank" rel="noopener" download>Download PDF ↓</a>
                    : <a className="pc-open" href={x.url} target="_blank" rel="noopener noreferrer">View original ↗</a>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
