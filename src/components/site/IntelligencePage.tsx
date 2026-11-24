import type React from "react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, LayoutGrid, List, SlidersHorizontal, X, ChevronLeft, ChevronRight, Maximize2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { SiteLayout } from "@/components/site/SiteLayout";
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { fitClampedText } from "@/lib/fit-lines";
import { splitSummary } from "@/lib/summary-cap";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { IntelStoryContent, type IntelArticle } from "@/components/site/IntelStoryContent";
import { getIntelArticle } from "@/lib/intel-article.functions";
import { IntelFlipCard } from "@/components/site/IntelFlipCard";
import SNAPSHOT from "@/data/intel-snapshot.json";
import "@/components/site/intelligence.css";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
const KIND: Record<string, string> = { github: "GitHub", muse: "Briefing", search: "Feed", site: "Website", web: "Website" };
const RANGES: [string, string, number][] = [["all", "Any time", 0], ["1", "Last 24 hours", 1], ["7", "Last 7 days", 7], ["30", "Last 30 days", 30], ["90", "Last 90 days", 90]];
const dateOf = (i: Item) => i.published_at || i.fetched_at || "";
const short = (d: string) => { const t = new Date(d); return isNaN(+t) ? "" : t.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }); };
const PER = 24;

function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(value + "T12:00:00") : undefined;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button variant="outline" className="intel-control intel-date" aria-label={label}><CalendarDays /><span>{selected ? selected.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : label}</span></Button></PopoverTrigger>
    <PopoverContent align="start" className="site intel-popover intel-calendar">
      <Calendar mode="single" selected={selected} onSelect={(d) => { onChange(d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : ""); setOpen(false); }} />
      {value && <Button variant="ghost" className="intel-action" onClick={() => { onChange(""); setOpen(false); }}>Clear date</Button>}
    </PopoverContent>
  </Popover>;
}

/** Intelligence archive, shared verbatim by the public site and the Terminal. */
export function IntelligencePage({ app = false }: { app?: boolean }) {
  const [items, setItems] = useState<Item[]>(SNAPSHOT as Item[]);
  const [kinds, setKinds] = useState<string[]>([]);
  const [hosts, setHosts] = useState<string[]>([]);
  const [hostQ, setHostQ] = useState("");
  const [range, setRange] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"new" | "old">("new");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"list" | "grid">("grid");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const cardsRef = useRef<HTMLDivElement>(null);
  const [openItem, setOpenItem] = useState<Item | null>(null);
  const [openArticle, setOpenArticle] = useState<IntelArticle | null>(null);
  const [openErr, setOpenErr] = useState("");
  useEffect(() => {
    if (!openItem) return;
    let live = true;
    setOpenArticle(null); setOpenErr("");
    getIntelArticle({ data: { url: openItem.url } })
      .then((a) => { if (!live) return; if (a) setOpenArticle(a); else setOpenErr("the full rewrite for this signal is still being prepared. The summary and source are shown below."); })
      .catch(() => live && setOpenErr("the article could not be loaded right now."));
    return () => { live = false; };
  }, [openItem]);
  useEffect(() => {
    fetch("/api/public/feed-items?all=1").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (d.items?.length) setItems(d.items); }).catch(() => {});
  }, []);
  // Tiny domain -> registry project map, so website signals can link to the company page.
  const [hostMap, setHostMap] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/canton/data/host-projects.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setHostMap).catch(() => {});
  }, []);
  useEffect(() => setPage(1), [kinds, hosts, range, from, to, sort, q]);

  const kindCounts = useMemo(() => { const c: Record<string, number> = {}; items.forEach((i) => { c[i.source_type] = (c[i.source_type] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [items]);
  const hostCounts = useMemo(() => { const c: Record<string, number> = {}; items.forEach((i) => { const h = i.host || "Canton"; c[h] = (c[h] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); }, [items]);
  const filtered = useMemo(() => {
    const days = RANGES.find((r) => r[0] === range)?.[2] || 0;
    const lo = from ? +new Date(from) : days ? Date.now() - days * 864e5 : 0;
    const hi = to ? +new Date(to) + 864e5 : Infinity;
    const ql = q.toLowerCase();
    const out = items.filter((i) => {
      const t = +new Date(dateOf(i));
      return (!kinds.length || kinds.includes(i.source_type)) && (!hosts.length || hosts.includes(i.host || "Canton")) && (!lo || t >= lo) && t < hi &&
        (!ql || (i.title + " " + (i.description || "") + " " + (i.host || "")).toLowerCase().includes(ql));
    });
    return out.sort((a, b) => (sort === "new" ? dateOf(b).localeCompare(dateOf(a)) : dateOf(a).localeCompare(dateOf(b))));
  }, [items, kinds, hosts, range, from, to, sort, q]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const shown = filtered.slice((page - 1) * PER, page * PER);
  useEffect(() => {
    const root = cardsRef.current;
    if (!root || view !== "grid") return;
    let frame = 0;
    let active = true;
    const fit = () => {
      if (!active) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        fitClampedText(root, ".intel-story h4", 2);
        fitClampedText(root, ".intel-story p", 5);
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    fit();
    void document.fonts.ready.then(fit);
    return () => { active = false; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [view, page, filtered]);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const go = (n: number) => { setPage(n); document.querySelector(".intel-main")?.scrollIntoView({ behavior: "smooth" }); };
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const active = kinds.length + hosts.length + (range !== "all" ? 1 : 0) + (from || to ? 1 : 0) + (q ? 1 : 0);
  const reset = () => { setKinds([]); setHosts([]); setRange("all"); setFrom(""); setTo(""); setQ(""); setHostQ(""); };
  const week = items.filter((i) => Date.now() - +new Date(dateOf(i)) < 7 * 864e5).length;
  const href = (i: Item) => `${app ? "/app" : ""}/feed/${slugOf(i.title)}`;
  const regHref = (i: Item) => {
    const h = (i.host || "").toLowerCase().replace(/^www\./, "");
    const id = hostMap[h];
    return id ? `/app/project/${id}` : undefined;
  };
  // Section shortcuts shown in the toolbar next to the layout switch. Inside the
  // Terminal every shortcut stays in the Terminal; on the public site it stays on
  // the public site, except Showcase and Developers, which have no public page yet.
  const SECTIONS = app
    ? [
        { href: "/app/feed", label: "Signals" },
        { href: "/app/research", label: "Research" },
        { href: "/app/intelligence", label: "Intelligence", current: true },
        { href: "/app/showcase", label: "Showcase" },
        { href: "/app/developers", label: "Developers" },
      ]
    : [
        { href: "/signals", label: "Signals" },
        { href: "/research", label: "Research" },
        { href: "/feed", label: "Intelligence", current: true },
        { href: "/app/showcase", label: "Showcase" },
        { href: "/app/developers", label: "Developers" },
      ];
  const Meta = ({ i }: { i: Item }) => (
    <div className="intel-meta"><span className="intel-tag">{KIND[i.source_type] || i.source_type}</span><span className="intel-host">{i.host}</span><span className="intel-dot">·</span><time dateTime={dateOf(i)}>{short(dateOf(i))} ET</time></div>
  );

  return (
    <Shell app={app}>
      <div className="intel">
        <header className="intel-head">
          <div>
            <div className="site-eyebrow">Intelligence Archive</div>
            <h1 className="intel-h1">Canton <em>Intelligence.</em></h1>
            <p className="intel-sub">What Canton companies shipped, said and published.</p>
          </div>
          <div className="intel-stats">
            <div><b>{items.length}</b><span>Signals</span></div>
            <div><b>{hostCounts.length}</b><span>Sources</span></div>
            <div><b>{week}</b><span>This week</span></div>
          </div>
        </header>

        <div className="intel-toolbar">
          <Button variant="outline" className="intel-action" aria-expanded={filtersOpen} aria-controls="intelligence-filters" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal />{filtersOpen ? "Hide filters" : "Show filters"}{active > 0 && <span className="intel-active">{active}</span>}</Button>
          {!filtersOpen && <div className="intel-seg intel-compact" aria-label="Article view">{(["grid", "list"] as const).map((v) => <Button variant="ghost" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === "grid" ? <LayoutGrid /> : <List />}{v === "grid" ? "Grid" : "List"}</Button>)}</div>}
          <nav className="intel-sections" aria-label="Site sections">{SECTIONS.map((s) => <a key={s.label} href={s.href} aria-current={s.current ? "page" : undefined}>{s.label}</a>)}</nav>
          {active > 0 && <Button variant="ghost" className="intel-link" onClick={reset}><X />Clear all</Button>}
        </div>
        <div className={`intel-layout${filtersOpen ? "" : " intel-layout-full"}`}>
          <div className="intel-filter-wrap" inert={!filtersOpen} aria-hidden={!filtersOpen}>
          <aside id="intelligence-filters" className="intel-filters" aria-label="Filters">
            <div className="intel-fhead"><b>Refine signals</b><Button variant="ghost" size="icon" className="intel-action" aria-label="Hide filters" onClick={() => setFiltersOpen(false)}><X /></Button></div>
            <label className="intel-f"><span>Search signals</span><div className="intel-search"><Input type="search" className="intel-in" placeholder="Keyword, company…" value={q} onChange={(e) => setQ(e.target.value)} /></div></label>
            <div className="intel-f"><span>Article view</span>
              <div className="intel-seg">{(["grid", "list"] as const).map((v) => <Button variant="ghost" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === "grid" ? <LayoutGrid /> : <List />}{v === "grid" ? "Grid" : "List"}</Button>)}</div>
            </div>
            <div className="intel-f"><span>Sort by</span>
              <Select value={sort} onValueChange={(v) => setSort(v === "old" ? "old" : "new")}><SelectTrigger className="intel-control" aria-label="Sort by"><SelectValue /></SelectTrigger><SelectContent className="site intel-popover"><SelectItem value="new">Newest first</SelectItem><SelectItem value="old">Oldest first</SelectItem></SelectContent></Select>
            </div>
            <div className="intel-f"><span>Signal Source</span>
              {kindCounts.map(([k, n]) => <label key={k} className="intel-check"><Checkbox className="intel-checkbox" checked={kinds.includes(k)} onCheckedChange={() => toggle(kinds, setKinds, k)} /><em>{KIND[k] || k}</em><i data-no-count>{n}</i></label>)}
            </div>
            <div className="intel-f"><span>Date published</span>
              <Select value={range} onValueChange={(v) => { setRange(v); setFrom(""); setTo(""); }}><SelectTrigger className="intel-control" aria-label="Date published"><SelectValue /></SelectTrigger><SelectContent className="site intel-popover">{RANGES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
              <div className="intel-dates"><DateFilter label="From date" value={from} onChange={(v) => { setFrom(v); setRange("all"); }} /><DateFilter label="To date" value={to} onChange={(v) => { setTo(v); setRange("all"); }} /></div>
            </div>
            <div className="intel-f"><span>Sources{hosts.length ? ` (${hosts.length})` : ""}</span>
              <div className="intel-search"><Input type="search" className="intel-in" aria-label="Find a source" placeholder="Find a source…" value={hostQ} onChange={(e) => setHostQ(e.target.value)} /></div>
              <div className="intel-hosts">
                {hostCounts.filter(([h]) => h.toLowerCase().includes(hostQ.toLowerCase())).map(([h, n]) => <label key={h} className="intel-check"><Checkbox className="intel-checkbox" checked={hosts.includes(h)} onCheckedChange={() => toggle(hosts, setHosts, h)} /><em>{h}</em><i data-no-count>{n}</i></label>)}
              </div>
            </div>
          </aside>
          </div>

          <main className="intel-main">
            <div className="intel-bar">
              <span><b>{filtered.length}</b> signals{active ? " match your filters" : ""}</span>
              <span>Page {page} of {pages}</span>
            </div>
            <div ref={cardsRef} className={view === "grid" ? "intel-grid" : "intel-list"}>
              {shown.map((i) => view === "grid" ? (
                <IntelFlipCard key={`${view}-${i.id}-${i.description}`} i={i} kind={KIND[i.source_type] || i.source_type} when={short(dateOf(i))} href={href(i)} registryHref={regHref(i)} onExpand={() => setOpenItem(i)} />
              ) : (
                <div key={`${view}-${i.id}-${i.description}`} className="intel-card">
                  <a className="intel-card-link" href={href(i)} aria-label={i.title}>
                    <Meta i={i} />
                    <div className="intel-story"><h4>{i.title}</h4><p>{splitSummary(i.title, i.description).body}</p></div>
                  </a>
                  <button type="button" className="intel-expand" aria-label={`Expand: ${i.title}`} title="Read full article" onClick={() => setOpenItem(i)}><Maximize2 /></button>
                </div>
              ))}
            </div>
            {!filtered.length && <div className="intel-empty">No signals match. <Button variant="ghost" className="intel-link" onClick={reset}>Clear filters</Button></div>}
            {pages > 1 && (
              <nav className="intel-pages" aria-label="Pages">
                <Button variant="outline" disabled={page === 1} onClick={() => go(page - 1)}><ChevronLeft />Prev</Button>
                {nums.map((n, k) => (<Fragment key={n}>{k > 0 && n - (nums[k - 1] ?? n) > 1 && <span className="intel-gap">…</span>}<Button variant="outline" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</Button></Fragment>))}
                <Button variant="outline" disabled={page === pages} onClick={() => go(page + 1)}>Next<ChevronRight /></Button>
              </nav>
            )}
          </main>
        </div>
      </div>
      <Dialog open={!!openItem} onOpenChange={(o) => { if (!o) setOpenItem(null); }}>
        <DialogContent className="site intel-overlay">
          {openItem && (
            <article>
              <DialogTitle className="sr-only">{openItem.title}</DialogTitle>
              <DialogDescription className="sr-only">Full Canton Signals article with sources and attribution.</DialogDescription>
              <a className="intel-overlay-open" href={href(openItem)}><ExternalLink />Open signal page</a>
              <IntelStoryContent item={openItem} article={openArticle} artErr={openErr} headingLevel={2} />
            </article>
          )}
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function Shell({ app, children }: { app: boolean; children: React.ReactNode }) {
  return app ? <div className="site intel-app-shell"><main>{children}</main></div> : <SiteLayout>{children}</SiteLayout>;
}
