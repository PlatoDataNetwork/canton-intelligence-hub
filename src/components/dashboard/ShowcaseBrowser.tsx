import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { fitClampedText } from "@/lib/fit-lines";
import { LogoImage } from '@/components/LogoImage';
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

/** One company: its Registry record joined with its published Showcase article. */
export type ShowcaseItem = {
  /** Article id, e.g. "spotlight-1a1z" — the dashboard route under /research/. */
  id: string;
  /** Registry project id, e.g. "1a1z". */
  pid: string;
  name: string;
  /** The article's own headline, with the "Showcase: <Company> — " lead-in dropped. */
  headline: string;
  /** Three-line company summary shown on the card. */
  summary: string;
  sector: string;
  logo?: string | undefined;
  domain?: string | undefined;
  stage?: string | undefined;
  relations: number;
  completeness: number;
};

const PAGE = 24;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const firstLetter = (n: string) => { const c = n.trim()[0]?.toUpperCase() ?? ""; return LETTERS.includes(c) ? c : "#"; };
const num = (n: number) => n.toLocaleString("en-US");

type SortKey = "az" | "za" | "sector" | "connected";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "az", label: "Name A–Z" },
  { key: "za", label: "Name Z–A" },
  { key: "sector", label: "By sector" },
  { key: "connected", label: "Most connected" },
];

export function ShowcaseBrowser({ items, total }: { items: ShowcaseItem[]; total: number }) {
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [letter, setLetter] = useState("");
  const [sort, setSort] = useState<SortKey>("az");
  const [limit, setLimit] = useState(PAGE);
  const [narrow, setNarrow] = useState(false);
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const topRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const allSorted = useMemo(() => [...items].sort((a, b) => a.name.localeCompare(b.name)), [items]);

  // On a phone the search field is short, so the placeholder is trimmed to fit.
  useEffect(() => {
    const mq = window.matchMedia("(max-width:640px)");
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Any change to the filters resets the window back to the first page.
  useEffect(() => { setLimit(PAGE); }, [q, sector, letter, sort]);

  const sectors = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of items) m.set(x.sector, (m.get(x.sector) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [items]);
  const letters = useMemo(() => {
    const s = new Set<string>();
    for (const x of items) s.add(firstLetter(x.name));
    return s;
  }, [items]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = items.filter((x) =>
      (!sector || x.sector === sector) &&
      (!letter || firstLetter(x.name) === letter) &&
      (!t || `${x.name} ${x.headline} ${x.summary} ${x.sector} ${x.domain ?? ""}`.toLowerCase().includes(t)));
    const by: Record<SortKey, (a: ShowcaseItem, b: ShowcaseItem) => number> = {
      az: (a, b) => a.name.localeCompare(b.name),
      za: (a, b) => b.name.localeCompare(a.name),
      sector: (a, b) => a.sector.localeCompare(b.sector) || a.name.localeCompare(b.name),
      connected: (a, b) => b.relations - a.relations || a.name.localeCompare(b.name),
    };
    return out.sort(by[sort]);
  }, [items, q, sector, letter, sort]);

  const slice = shown.slice(0, limit);

  // Trim clamped card text to whole words so the CSS clamp never slices a word or shows "…".
  useEffect(() => {
    const run = () => {
      const g = gridRef.current;
      if (!g) return;
      fitClampedText(g, ".sc-h2", 3);
      fitClampedText(g, ".sc-card p", 4);
    };
    run();
    window.addEventListener("resize", run);
    return () => window.removeEventListener("resize", run);
  }, [slice, layout]);
  const filtering = !!(q || sector || letter);
  const clear = () => { setQ(""); setSector(""); setLetter(""); };
  const pickLetter = (l: string) => { setLetter((cur) => (cur === l ? "" : l)); topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); };

  return (
    <main className="sc">
      <div className="sc-intro">
        <PageHeader as="header" className="page-head-inset" eyebrow="Company Showcases" primary="Canton Showcase." secondary="Every company, profiled." lede="Every company building on the Canton Network, profiled from its own website and directory listing." />
        <div className="sc-stats">
          <span><b>{num(items.length)}</b> companies profiled</span>
          <span><b>{num(sectors.length)}</b> sectors</span>
          <span><b>{num(Math.round((items.length / Math.max(1, total)) * 100))}%</b> of the {num(total)}-entry Registry</span>
        </div>
      </div>

      <div className="sc-bar" ref={topRef}>
        <label className="sc-search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={narrow ? "Search companies…" : "Search companies or topics…"} aria-label="Search companies" />
          {q && <button type="button" className="sc-x" onClick={() => setQ("")} aria-label="Clear search">✕</button>}
        </label>
        <KitSelect className="sc-pick" value={sector} aria-label="Filter by sector" onChange={(e) => setSector(e.target.value)}>
          <option value="">All Sectors</option>
          {sectors.map(([x]) => <option key={x} value={x}>{x}</option>)}
        </KitSelect>
        <KitSelect className="sc-pick" value="" aria-label="Open a company profile" onChange={(e) => { const id = e.target.value; if (id) navigate({ to: "/$", params: { _splat: `research/${id}` } }); }}>
          <option value="">All Companies</option>
          {allSorted.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </KitSelect>
        <KitSelect className="sc-pick" value={sort} aria-label="Sort companies" onChange={(e) => setSort(e.target.value as SortKey)}>
          {SORTS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </KitSelect>
        <div className="sc-layout" role="group" aria-label="Layout">
          <button type="button" className={layout === "grid" ? "on" : ""} aria-pressed={layout === "grid"} aria-label="Grid view" onClick={() => setLayout("grid")}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></svg></button>
          <button type="button" className={layout === "list" ? "on" : ""} aria-pressed={layout === "list"} aria-label="List view" onClick={() => setLayout("list")}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M5 6h14M5 12h14M5 18h14" /></svg></button>
        </div>
      </div>

      <div className="sc-rail sc-az" role="group" aria-label="Jump to letter">
        {LETTERS.map((l) => (
          <button key={l} type="button" className={`sc-l${letter === l ? " on" : ""}${letters.has(l) ? "" : " off"}`} disabled={!letters.has(l)} aria-pressed={letter === l} onClick={() => pickLetter(l)}>{l}</button>
        ))}
        <button type="button" className={`sc-l${letter === "#" ? " on" : ""}${letters.has("#") ? "" : " off"}`} disabled={!letters.has("#")} aria-pressed={letter === "#"} onClick={() => pickLetter("#")}>#</button>
      </div>

      <div className="sc-count">
        <span>Showing <b>{num(slice.length)}</b> of <b>{num(shown.length)}</b> {shown.length === 1 ? "company" : "companies"}{filtering && " filtered"}</span>
        {filtering && <button type="button" className="sc-clear" onClick={clear}>Clear filters ✕</button>}
      </div>

      {slice.length ? (
        <div ref={gridRef} className={`sc-grid${layout === "list" ? " sc-list" : ""}`}>
          {slice.map((x, i) => <Card key={x.id} x={x} eager={i < 4} />)}
        </div>
      ) : (
        <div className="sc-empty">
          <p>No company matches {q && <>“<b>{q}</b>”</>}{sector && <> in <b>{sector}</b></>}{letter && <> starting with <b>{letter}</b></>}.</p>
          <button type="button" className="sc-clear" onClick={clear}>Clear filters ✕</button>
        </div>
      )}

      {shown.length > slice.length && (
        <div className="sc-more">
          <button type="button" onClick={() => setLimit((n) => n + PAGE)}>Show {Math.min(PAGE, shown.length - slice.length)} more</button>
          <span>{num(shown.length - slice.length)} left</span>
        </div>
      )}
    </main>
  );
}

/** Company card: logo + name upper-left, sector upper-right, article headline, three-line summary. */
function Card({ x, eager }: { x: ShowcaseItem; eager: boolean }) {
  const [bad, setBad] = useState(false);
  return (
    <Link className="sc-card" to="/$" params={{ _splat: `research/${x.id}` }}>
      <div className="sc-head">
        {x.logo && !bad
          ? <LogoImage className="sc-logo" src={x.logo} width={42} height={42} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBad(true)} />
          : <span className="sc-logo ph" aria-hidden>{x.name[0]}</span>}
        <span className="sc-id">
          <b>{x.name}</b>
          <span className="sc-sect">{x.sector}</span>
        </span>
      </div>
      <h2 className="sc-h2">{x.headline}</h2>
      <p>{x.summary}</p>
      <div className="sc-foot"><span>Canton Signals</span><span>Showcase</span></div>
    </Link>
  );
}
