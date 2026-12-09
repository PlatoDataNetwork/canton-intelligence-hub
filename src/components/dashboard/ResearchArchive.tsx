import { useMemo, useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { fitClampedText } from "@/lib/fit-lines";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

const TINTS = ["#FAFAFA","#9A9A9A","#3FD68B","#FF5A47","#4FB6F5","#B478F5","#FF2E9A","#3B72F0","#8B2FE8","#8A8F99","#3BFF7A","#FFD027","#FF7A1A","#F7A8D8","#3EE8E0","#5B3BF5","#C9A8E8","#8FF0C4","#FFC59B","#FF7A66","#D6203A","#F3A72E","#2E8F92","#6C7CB8","#B6FF2E","#D42EE8","#FF1E56"];

// Pre-cropped 16:9 WebP variants served same-origin (public/canton/img/cards).
const CARD = "/canton/img/cards/";
const imgSet = (n: string) => ({ src: `${CARD}${n}-640.webp`, srcSet: [400, 640, 960].map((w) => `${CARD}${n}-${w}.webp ${w}w`).join(", ") });
const SIZES = "(max-width: 640px) 100vw, (max-width: 1100px) 50vw, 400px";
const BIRDS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => imgSet(`bird-${i}`));
const ANDROID = imgSet("infiniti-android");

export type ArchiveDoc = {
  time?: string | undefined; id: string; kind: string; date: string; author: string; source: string; title: string; desc: string;
  /** Company name shown as the card's first line; when set, the title reads as its headline. */
  org?: string };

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
  /** Card treatment: "feed" = two per row, no artwork, source/category header, label + date footer. */
  card?: "default" | "feed";
  /** Left-hand label in the footer row of the feed treatment. */
  footLabel?: string;
  /** Fixed right-hand footer label for feed cards (replaces the date). */
  footRight?: string;
  /** Numeric date/time stamp in the card's top-right corner instead of the footer. */
  stampTop?: boolean;
  /** Feed cards per row on wide screens (default 2). */
  feedCols?: 2 | 3 | 4;
  /** Summary lines shown on feed cards. */
  bodyLines?: number;
  /** Hide the built-in title/lede when the page renders its own header. */
  hideTitle?: boolean;
  /** Small accent line above the title (shared PageHeader). */
  eyebrow?: string;
  /** Grey second line of the title (shared PageHeader). */
  secondary?: string;
};

export function ResearchArchive({ items, eyebrow = "Research", secondary, title = "Infiniti Research.", lede = "Long-form research on the Canton Network, institutional tokenization and real-world assets.", head = "RESEARCH PAPERS", placeholder = "Search topics...", storageKey = "ci-research-view", base = "research", art = "birds", hrefFor, sourceDateFor = "", footDate = true, card = "default", footLabel = "Canton Signals", footRight, feedCols = 2, stampTop = false, bodyLines = 3, hideTitle = false }: ArchiveProps) {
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
    const nameOf = (x: ArchiveDoc) => x.org || x.title;
    const t = q.trim().toLowerCase();
    const now = Date.now();
    const out = items.filter((x) => {
      if (t && !`${x.org || ""} ${x.title} ${x.desc} ${x.kind}`.toLowerCase().includes(t)) return false;
      if (cat && x.kind !== cat) return false;
      if (src && x.source !== src) return false;
      if (range && now - Date.parse(x.date) > Number(range) * DAY) return false;
      return true;
    });
    if (sort === "old") out.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    else if (sort === "az") out.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    else if (hasDates) out.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    else out.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    return out;
  }, [items, q, cat, src, range, sort]);
  useEffect(() => setPage(1), [q, cat, src, range, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const slice = shown.slice((page - 1) * PAGE, page * PAGE);
  const fmt = (d: string) => { const t = Date.parse(d); return Number.isNaN(t) ? d : new Date(t).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "2-digit" }); };
  const fmtLong = (d: string) => { const t = Date.parse(d); return Number.isNaN(t) ? d : new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); };
  const feed = card === "feed";
  const gridRef = useRef<HTMLDivElement>(null);

  // Feed cards are narrow, so the CSS clamp would slice titles and summaries mid-word.
  // Trim each one to the last whole word that still fits its allowed lines.
  useEffect(() => {
    if (!feed) return;
    const el = gridRef.current;
    if (!el) return;
    const run = () => {
      fitClampedText(el, ".ra-feed .ra-body h2", 2);
      fitClampedText(el, ".ra-feed .ra-body p", bodyLines);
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
  }, [feed, view, slice, bodyLines]);

  return (
    <main className="ra" style={{ ["--ra-body-lines" as string]: bodyLines }}>
      {!hideTitle && <PageHeader as="header" className="page-head-inset" eyebrow={eyebrow} primary={title} secondary={secondary} lede={lede} />}
      {!hideTitle && <div className="ra-head"><span>{head}</span></div>}
      <div className="ra-bar">
        <label className="ra-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Search" />
        </label>
        <KitSelect value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All Categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</KitSelect>
        <KitSelect value={src} onChange={(e) => setSrc(e.target.value)} aria-label="Source"><option value="">All Sources</option>{srcs.map((c) => <option key={c}>{c}</option>)}</KitSelect>
        {hasDates && <KitSelect value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date"><option value="">All Dates</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></KitSelect>}
        <KitSelect value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="new">Newest First</option><option value="old">Oldest First</option><option value="az">A–Z</option></KitSelect>
        <div className="ra-views" role="group" aria-label="Layout">
          <button type="button" className={view === "grid" ? "on" : ""} onClick={() => pick("grid")} aria-label="Grid view" aria-pressed={view === "grid"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          </button>
          <button type="button" className={view === "list" ? "on" : ""} onClick={() => pick("list")} aria-label="List view" aria-pressed={view === "list"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
          </button>
        </div>
      </div>
      <div ref={gridRef} className={view === "grid" ? (feed ? `ra-grid ra-feed-grid${feedCols === 4 ? " ra-feed-grid-4" : feedCols === 3 ? " ra-feed-grid-3" : ""}` : "ra-grid") : "ra-list"}>
        {slice.map((x, idx) => {
          const eager = idx < 4;
          const [aFirst, ...aRest] = (x.author.includes("|") ? x.author.split("|") : x.author.split(" ")).map((s) => s.trim());
          const aTail = aRest.join(" ");
          const hasDate = !!x.date && !Number.isNaN(Date.parse(x.date));
          const cls = "ra-card" + (feed ? " ra-feed" : "");
          const inner = (<>
            {!feed && <div className="ra-img">{art === "android"
              ? <><img {...ANDROID} sizes={SIZES} width={640} height={360} alt="" loading={eager ? "eager" : "lazy"} decoding="async" style={{ filter: "grayscale(1) contrast(1.12)" }} /><i className="ra-tint" style={{ background: TINTS[hashOf(x.id) % TINTS.length], mixBlendMode: "color" }} /><i className="ra-tint" style={{ background: TINTS[hashOf(x.id) % TINTS.length], mixBlendMode: "soft-light" }} /></>
              : <img {...birdFor(x.id)} sizes={SIZES} width={640} height={360} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />}</div>}
            <div className="ra-body">
              {x.org
                ? <div className="ra-meta"><span className="ra-org">{x.org}</span><span>{x.kind}</span></div>
                : feed
                  ? <div className="ra-meta"><span>{x.source}</span><span className={stampTop ? "ra-stamp" : undefined} style={stampTop ? { whiteSpace: "nowrap" } : undefined}>{stampTop ? (hasDate ? new Date(Date.parse(x.date)).toLocaleDateString("en-US", { month: "2-digit", day: "2-digit", year: "numeric" }) : x.date) + (x.time ? ` · ${x.time} EST` : "") : x.kind}</span></div>
                  : <div className="ra-meta"><span>{x.kind}</span><span>{sourceDateFor && x.source === sourceDateFor && hasDate ? fmt(x.date) : x.source}</span></div>}
              <h2 className={x.org ? "ra-h2" : undefined}>{x.title}</h2>
              <p>{x.desc}</p>
              {feed
                ? <div className="ra-meta ra-foot"><span>{footLabel}</span><span>{footRight ?? (stampTop ? x.kind : hasDate ? fmtLong(x.date) : x.date || "Date unavailable")}</span></div>
                : <div className="ra-meta ra-foot"><span>{aFirst}</span><span>{aTail}{footDate && hasDate && <span className="ra-date">{fmt(x.date)}</span>}</span></div>}
            </div>
          </>);
          return hrefFor
            ? <a key={x.id} className={cls} href={hrefFor(x)}>{inner}</a>
            : <Link key={x.id} className={cls} to="/$" params={{ _splat: `${base}/${x.id}` }}>{inner}</Link>;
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
