import { useMemo, useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import b1 from "@/assets/birds/bird-1.jpg.asset.json";
import b2 from "@/assets/birds/bird-2.jpg.asset.json";
import b3 from "@/assets/birds/bird-3.jpg.asset.json";
import b4 from "@/assets/birds/bird-4.jpg.asset.json";
import b5 from "@/assets/birds/bird-5.jpg.asset.json";
import b6 from "@/assets/birds/bird-6.jpg.asset.json";
import b7 from "@/assets/birds/bird-7.jpg.asset.json";
import b8 from "@/assets/birds/bird-8.jpg.asset.json";
import b9 from "@/assets/birds/bird-9.jpg.asset.json";
import android from "@/assets/android/infiniti-android.jpg.asset.json";

const TINTS = ["#FAFAFA","#9A9A9A","#3FD68B","#FF5A47","#4FB6F5","#B478F5","#FF2E9A","#3B72F0","#8B2FE8","#8A8F99","#3BFF7A","#FFD027","#FF7A1A","#F7A8D8","#3EE8E0","#5B3BF5","#C9A8E8","#8FF0C4","#FFC59B","#FF7A66","#D6203A","#F3A72E","#2E8F92","#6C7CB8","#B6FF2E","#D42EE8","#FF1E56"];

// Asset URLs are root-relative and only served on the Lovable host; external
// hosts (canton.w3ai.io) proxy pages but not the asset path, so prefix there.
const assetUrl = (url: string) =>
  (typeof location !== "undefined" && /(^|\.)w3ai\.io$/.test(location.hostname) ? "https://canton-ecosystem-compass.lovable.app" : "") + url;

const BIRDS = [b1, b2, b3, b4, b5, b6, b7, b8, b9].map((b) => assetUrl(b.url));
const ANDROID = assetUrl(android.url);

export type ArchiveDoc = { id: string; kind: string; date: string; author: string; source: string; title: string; desc: string };

/** Stable "random" bird per article so a card keeps its image between visits. */
function hashOf(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
const birdFor = (id: string) => BIRDS[hashOf(id) % BIRDS.length];

const DAY = 86_400_000;
const PAGE = 12;

type ArchiveProps = {
  items: ArchiveDoc[];
  title?: string;
  lede?: string;
  head?: string;
  placeholder?: string;
  storageKey?: string;
  /** Dashboard section the cards link into, e.g. "research" or "showcase". */
  base?: string;
  /** Card artwork: bird pictures, or the tinted Android artwork. */
  art?: "birds" | "android";
  /** External link per card; when set, cards are plain links instead of dashboard links. */
  hrefFor?: (x: ArchiveDoc) => string;
  /** Source label that carries no information (e.g. our own host): show the story date in its place. */
  sourceDateFor?: string;
  /** Whether the author row at the bottom of the card also prints the date. */
  footDate?: boolean;
};

export function ResearchArchive({ items, title = "Infiniti Research.", lede = "Long-form research on the Canton Network, institutional tokenization and real-world assets.", head = "RESEARCH PAPERS", placeholder = "Search topics...", storageKey = "ci-research-view", base = "research", art = "birds", hrefFor, sourceDateFor = "", footDate = true }: ArchiveProps) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [src, setSrc] = useState("");
  const [range, setRange] = useState("");
  const [sort, setSort] = useState("new");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  useEffect(() => { const v = localStorage.getItem(storageKey); if (v === "list" || v === "grid") setView(v); }, [storageKey]);
  const pick = (v: "grid" | "list") => { setView(v); localStorage.setItem(storageKey, v); };
  const hasDates = useMemo(() => items.some((x) => !Number.isNaN(Date.parse(x.date))), [items]);

  const cats = useMemo(() => [...new Set(items.map((x) => x.kind))].sort(), [items]);
  const srcs = useMemo(() => [...new Set(items.map((x) => x.source))].sort(), [items]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const now = Date.now();
    const out = items.filter((x) => {
      if (t && !`${x.title} ${x.desc} ${x.kind}`.toLowerCase().includes(t)) return false;
      if (cat && x.kind !== cat) return false;
      if (src && x.source !== src) return false;
      if (range && now - Date.parse(x.date) > Number(range) * DAY) return false;
      return true;
    });
    if (sort === "old") out.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    else if (sort === "az") out.sort((a, b) => a.title.localeCompare(b.title));
    else if (hasDates) out.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    else out.sort((a, b) => a.title.localeCompare(b.title));
    return out;
  }, [items, q, cat, src, range, sort]);
  useEffect(() => setPage(1), [q, cat, src, range, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const slice = shown.slice((page - 1) * PAGE, page * PAGE);
  const fmt = (d: string) => { const t = Date.parse(d); return Number.isNaN(t) ? d : new Date(t).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" }); };

  return (
    <main className="ra">
      <h1 className="ra-title">{title}</h1>
      <p className="ra-lede">{lede}</p>
      <div className="ra-head"><span>{head}</span></div>
      <div className="ra-bar">
        <label className="ra-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Search" />
        </label>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All Categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Source"><option value="">All Sources</option>{srcs.map((c) => <option key={c}>{c}</option>)}</select>
        {hasDates && <select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date"><option value="">All Dates</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select>}
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="new">Newest First</option><option value="old">Oldest First</option><option value="az">A–Z</option></select>
        <div className="ra-views" role="group" aria-label="Layout">
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => pick("grid")} aria-label="Grid view" aria-pressed={view === "grid"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          </button>
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => pick("list")} aria-label="List view" aria-pressed={view === "list"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
          </button>
        </div>
      </div>
      <div className={view === "grid" ? "ra-grid" : "ra-list"}>
        {slice.map((x) => {
          const [aFirst, ...aRest] = x.author.split(" ");
          const aTail = aRest.join(" ");
          const hasDate = !!x.date && !Number.isNaN(Date.parse(x.date));
          const inner = (<>
            <div className="ra-img">{art === "android"
              ? <><img src={ANDROID} alt="" loading="lazy" style={{ filter: "grayscale(1) contrast(1.12)" }} /><i className="ra-tint" style={{ background: TINTS[hashOf(x.id) % TINTS.length], mixBlendMode: "color" }} /><i className="ra-tint" style={{ background: TINTS[hashOf(x.id) % TINTS.length], mixBlendMode: "soft-light" }} /></>
              : <img src={birdFor(x.id)} alt="" loading="lazy" />}</div>
            <div className="ra-body">
              <div className="ra-meta"><span>{x.kind}</span><span>{sourceDateFor && x.source === sourceDateFor && hasDate ? fmt(x.date) : x.source}</span></div>
              <h2>{x.title}</h2>
              <p>{x.desc}</p>
              <div className="ra-meta ra-foot"><span>{aFirst}</span><span>{aTail}{footDate && hasDate && <span className="ra-date">{fmt(x.date)}</span>}</span></div>
            </div>
          </>);
          return hrefFor
            ? <a key={x.id} className="ra-card" href={hrefFor(x)}>{inner}</a>
            : <Link key={x.id} className="ra-card" to="/app/$" params={{ _splat: `${base}/${x.id}` }}>{inner}</Link>;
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
