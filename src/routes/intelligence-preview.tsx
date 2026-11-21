import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, LayoutGrid, List, Search, SlidersHorizontal, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { fitClampedText } from "@/lib/fit-lines";
import SNAPSHOT from "@/data/intel-snapshot.json";
import "@/intel-preview/intel-preview.css";

export const Route = createFileRoute("/intelligence-preview")({
  head: () => meta("Intelligence Redesign Preview — Canton Open Intelligence", "Design preview of a new Canton Intelligence layout: filter panel, lead stories and a paged signal stream."),
  component: Preview,
});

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
    <PopoverTrigger asChild><Button variant="outline" className="ipv-control ipv-date" aria-label={label}><CalendarDays /><span>{selected ? selected.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : label}</span></Button></PopoverTrigger>
    <PopoverContent align="start" className="site ipv-popover ipv-calendar">
      <Calendar mode="single" selected={selected} onSelect={(d) => { onChange(d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : ""); setOpen(false); }} />
      {value && <Button variant="ghost" className="ipv-action" onClick={() => { onChange(""); setOpen(false); }}>Clear date</Button>}
    </PopoverContent>
  </Popover>;
}

function Preview() {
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
  const [filtersOpen, setFiltersOpen] = useState(true);
  const cardsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (d.items?.length) setItems(d.items); }).catch(() => {});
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
        fitClampedText(root, ".ipv-story h4", 2);
        fitClampedText(root, ".ipv-story p", 3);
      });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    fit();
    void document.fonts.ready.then(fit);
    return () => { active = false; observer.disconnect(); cancelAnimationFrame(frame); };
  }, [view, page, filtered]);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const go = (n: number) => { setPage(n); document.querySelector(".ipv-main")?.scrollIntoView({ behavior: "smooth" }); };
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const active = kinds.length + hosts.length + (range !== "all" ? 1 : 0) + (from || to ? 1 : 0) + (q ? 1 : 0);
  const reset = () => { setKinds([]); setHosts([]); setRange("all"); setFrom(""); setTo(""); setQ(""); setHostQ(""); };
  const week = items.filter((i) => Date.now() - +new Date(dateOf(i)) < 7 * 864e5).length;
  const href = (i: Item) => `/intelligence/${slugOf(i.title)}`;
  const Meta = ({ i }: { i: Item }) => (
    <div className="ipv-meta"><span className="ipv-tag">{KIND[i.source_type] || i.source_type}</span><span className="ipv-host">{i.host}</span><span className="ipv-dot">·</span><time dateTime={dateOf(i)}>{short(dateOf(i))} ET</time></div>
  );

  return (
    <SiteLayout>
      <div className="ipv">
        <header className="ipv-head">
          <div>
            <div className="site-eyebrow">Intelligence · Design preview</div>
            <h1 className="ipv-h1">Canton <em>Signals.</em></h1>
            <p className="ipv-sub">What Canton companies shipped, said and published.</p>
          </div>
          <div className="ipv-stats">
            <div><b>{items.length}</b><span>Signals</span></div>
            <div><b>{week}</b><span>This week</span></div>
            <div><b>{hostCounts.length}</b><span>Sources</span></div>
          </div>
        </header>

        <div className="ipv-toolbar">
          <Button variant="outline" className="ipv-action" aria-expanded={filtersOpen} aria-controls="intelligence-filters" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal />{filtersOpen ? "Hide filters" : "Show filters"}{active > 0 && <span className="ipv-active">{active}</span>}</Button>
          {!filtersOpen && <div className="ipv-seg ipv-compact" aria-label="Article view">{(["grid", "list"] as const).map((v) => <Button variant="ghost" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === "grid" ? <LayoutGrid /> : <List />}{v === "grid" ? "Grid" : "List"}</Button>)}</div>}
          {active > 0 && <Button variant="ghost" className="ipv-link" onClick={reset}><X />Clear all</Button>}
        </div>
        <div className={`ipv-layout${filtersOpen ? "" : " ipv-layout-full"}`}>
          <div className="ipv-filter-wrap" inert={!filtersOpen} aria-hidden={!filtersOpen}>
          <aside id="intelligence-filters" className="ipv-filters" aria-label="Filters">
            <div className="ipv-fhead"><b>Refine signals</b><Button variant="ghost" size="icon" className="ipv-action" aria-label="Hide filters" onClick={() => setFiltersOpen(false)}><X /></Button></div>
            <label className="ipv-f"><span>Search stories</span><div className="ipv-search"><Search /><Input className="ipv-in" placeholder="Keyword, company…" value={q} onChange={(e) => setQ(e.target.value)} /></div></label>
            <div className="ipv-f"><span>Article view</span>
              <div className="ipv-seg">{(["grid", "list"] as const).map((v) => <Button variant="ghost" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === "grid" ? <LayoutGrid /> : <List />}{v === "grid" ? "Grid" : "List"}</Button>)}</div>
            </div>
            <div className="ipv-f"><span>Sort by</span>
              <Select value={sort} onValueChange={(v) => setSort(v === "old" ? "old" : "new")}><SelectTrigger className="ipv-control" aria-label="Sort by"><SelectValue /></SelectTrigger><SelectContent className="site ipv-popover"><SelectItem value="new">Newest first</SelectItem><SelectItem value="old">Oldest first</SelectItem></SelectContent></Select>
            </div>
            <div className="ipv-f"><span>Story type</span>
              {kindCounts.map(([k, n]) => <label key={k} className="ipv-check"><Checkbox className="ipv-checkbox" checked={kinds.includes(k)} onCheckedChange={() => toggle(kinds, setKinds, k)} /><em>{KIND[k] || k}</em><i data-no-count>{n}</i></label>)}
            </div>
            <div className="ipv-f"><span>Date published</span>
              <Select value={range} onValueChange={(v) => { setRange(v); setFrom(""); setTo(""); }}><SelectTrigger className="ipv-control" aria-label="Date published"><SelectValue /></SelectTrigger><SelectContent className="site ipv-popover">{RANGES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
              <div className="ipv-dates"><DateFilter label="From date" value={from} onChange={(v) => { setFrom(v); setRange("all"); }} /><DateFilter label="To date" value={to} onChange={(v) => { setTo(v); setRange("all"); }} /></div>
            </div>
            <div className="ipv-f"><span>Sources{hosts.length ? ` (${hosts.length})` : ""}</span>
              <div className="ipv-search"><Search /><Input className="ipv-in" aria-label="Find a source" placeholder="Find a source…" value={hostQ} onChange={(e) => setHostQ(e.target.value)} /></div>
              <div className="ipv-hosts">
                {hostCounts.filter(([h]) => h.toLowerCase().includes(hostQ.toLowerCase())).map(([h, n]) => <label key={h} className="ipv-check"><Checkbox className="ipv-checkbox" checked={hosts.includes(h)} onCheckedChange={() => toggle(hosts, setHosts, h)} /><em>{h}</em><i data-no-count>{n}</i></label>)}
              </div>
            </div>
          </aside>
          </div>

          <main className="ipv-main">
            <div className="ipv-bar">
              <span><b>{filtered.length}</b> signals{active ? " match your filters" : ""}</span>
              <span>Page {page} of {pages}</span>
            </div>
            <div ref={cardsRef} className={view === "grid" ? "ipv-grid" : "ipv-list"}>
              {shown.map((i) => (
                <a key={`${view}-${i.id}-${i.description}`} className="ipv-card" href={href(i)} aria-label={i.title}>
                  <Meta i={i} />
                  <div className="ipv-story"><h4>{i.title}</h4><p>{i.description}</p></div>
                </a>
              ))}
            </div>
            {!filtered.length && <div className="ipv-empty">No signals match. <Button variant="ghost" className="ipv-link" onClick={reset}>Clear filters</Button></div>}
            {pages > 1 && (
              <nav className="ipv-pages" aria-label="Pages">
                <Button variant="outline" disabled={page === 1} onClick={() => go(page - 1)}><ChevronLeft />Prev</Button>
                {nums.map((n, k) => (<Fragment key={n}>{k > 0 && n - (nums[k - 1] ?? n) > 1 && <span className="ipv-gap">…</span>}<Button variant="outline" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</Button></Fragment>))}
                <Button variant="outline" disabled={page === pages} onClick={() => go(page + 1)}>Next<ChevronRight /></Button>
              </nav>
            )}
          </main>
        </div>
      </div>
    </SiteLayout>
  );
}
