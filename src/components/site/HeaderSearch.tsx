import { useEffect, useRef, useState } from "react";
import { Search, ArrowRight, CornerDownLeft } from "lucide-react";
import { algoliaQuery, highlightParts, hitHref, type AlgoliaHit } from "@/lib/algolia";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

const CATEGORIES = [
  ["", "All"], ["project", "Projects"], ["story", "Intelligence"],
  ["research", "Research & white papers"], ["source", "Sources"], ["page", "Pages"],
] as const;
const ORDER = [["page", "Pages & sections"], ["project", "Project Registry"],
  ["story", "Intelligence"], ["research", "Research & white papers"],
  ["source", "Sources"], ["repo", "Repositories"], ["news", "News"]] as const;

/** One browser-only Algolia search experience for public and dashboard headers. */
export function HeaderSearch({ fullWidth = false, dashboard = false, compact = false, sidebar = false }: { fullWidth?: boolean; dashboard?: boolean; compact?: boolean; sidebar?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hits, setHits] = useState<AlgoliaHit[]>([]);
  const [active, setActive] = useState(-1);
  const seq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // The sidebar box carries an "F" keycap, so that key really does open the search.
  useEffect(() => {
    if (!sidebar) return;
    const onKey = (event: KeyboardEvent) => {
      if (open || event.key.toLowerCase() !== "f" || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(input|textarea|select)$/i.test(target.tagName))) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sidebar, open]);

  useEffect(() => {
    const id = ++seq.current;
    if (!open) return;
    setLoading(true);
    setError(false);
    setActive(-1);
    const timer = setTimeout(() => {
      algoliaQuery({ query: q.trim(), hitsPerPage: 40,
        ...(category ? { filters: `type:${category}` } : {}),
        attributesToRetrieve: ["type", "name", "desc", "kind", "published", "href", "external"],
        attributesToHighlight: ["name", "desc"],
      }).then((result) => {
        if (id !== seq.current) return;
        setHits(result.hits);
        setLoading(false);
      }).catch(() => {
        if (id !== seq.current) return;
        setHits([]);
        setError(true);
        setLoading(false);
      });
    }, q ? 180 : 0);
    return () => { clearTimeout(timer); seq.current++; };
  }, [q, open, category]);

  const groups = ORDER.map(([key, label]) => ({ key, label, items: hits.filter(h => h.type === key) })).filter(g => g.items.length);
  const flat = groups.flatMap(g => g.items);
  useEffect(() => {
    if (active >= 0) resultsRef.current?.querySelector(`[data-result="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const go = (hit: AlgoliaHit) => {
    const { to, external } = hitHref(hit);
    setOpen(false);
    if (external) window.open(to, "_blank", "noopener,noreferrer");
    else window.location.assign(to);
  };
  const seeAll = () => window.location.assign(`/search?q=${encodeURIComponent(q.trim())}`);
  let index = -1;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {compact ? <Button variant="ghost" size="icon" className="pb-btn" aria-label="Search Canton Signals" title="Search" aria-haspopup="dialog" onClick={() => setOpen(true)}><Search size={16} aria-hidden="true" /></Button> : sidebar ? <div className="ci-side-search">
        <Button variant="ghost" className="ci-side-search-box" aria-label="Search Canton Signals" title="Search Canton Signals (press F)" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Search size={14} aria-hidden="true" /><span>Find</span><kbd aria-hidden="true">F</kbd>
        </Button>
      </div> : <div className={`site-search${fullWidth ? " full" : ""}${dashboard ? " dashboard-search" : ""}`}>
        <Button variant="ghost" className="search-launch" aria-label="Search Canton Signals" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <Search size={16} aria-hidden="true" /><span>Search Canton Signals…</span>
        </Button>
      </div>}
      <DialogContent className="canton-search-dialog" aria-describedby={undefined} onOpenAutoFocus={event => { event.preventDefault(); inputRef.current?.focus(); }}>
        <header className="search-modal-header"><DialogTitle>Canton Signals <span>Search</span></DialogTitle></header>
        <div className="search-modal-input">
          <Input ref={inputRef} type="search" value={q} placeholder="Search projects, intelligence, research…" aria-label="Search all Canton Signals content" autoComplete="off" spellCheck={false}
            aria-controls="canton-search-results" aria-activedescendant={active >= 0 ? `canton-result-${active}` : undefined}
            onChange={event => setQ(event.target.value)} onKeyDown={event => {
              if (event.key === "ArrowDown") { event.preventDefault(); setActive(a => Math.min(a + 1, flat.length - 1)); }
              if (event.key === "ArrowUp") { event.preventDefault(); setActive(a => Math.max(a - 1, -1)); }
              if (event.key === "Enter") { event.preventDefault(); const hit = flat[active]; if (hit) go(hit); else if (q.trim()) seeAll(); }
            }} />
        </div>
        <nav className="search-categories" aria-label="Search categories">
          {CATEGORIES.map(([key, label]) => <Button key={key} variant="ghost" className={category === key ? "selected" : ""} aria-pressed={category === key} onClick={() => setCategory(key)}>{label}</Button>)}
        </nav>
        <div className="search-modal-results" ref={resultsRef} id="canton-search-results" role="listbox" aria-label="Search results" aria-busy={loading}>
          {loading ? <div className="search-modal-note" role="status">Searching…</div> : error ? <div className="search-modal-note" role="alert">Search is temporarily unavailable. Please try again.</div> : flat.length === 0 ? <div className="search-modal-note">No results for “{q.trim()}”.</div> : groups.map(group => (
            <section key={group.key} className="search-result-group" role="group" aria-label={group.label}>
              <h2>{group.label}<span>{group.items.length}</span></h2>
              {group.items.map(hit => {
                const i = ++index;
                return <Button key={hit.objectID} variant="ghost" id={`canton-result-${i}`} data-result={i} role="option" aria-selected={active === i} className={`search-result${active === i ? " active" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => go(hit)}>
                  <span className="search-result-text"><strong><Hl v={hit._highlightResult?.name?.value} f={String(hit.name ?? "")} /></strong>
                    {hit.desc && <span><Hl v={hit._highlightResult?.desc?.value} f={hit.desc} /></span>}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>;
              })}
            </section>
          ))}
        </div>
        <footer className="search-modal-footer"><span>Powered by Algolia</span><Button variant="ghost" onClick={seeAll}>See all results<CornerDownLeft size={15} /></Button></footer>
      </DialogContent>
    </Dialog>
  );
}

function Hl({ v, f }: { v: string | undefined; f: string }) {
  if (!v) return <>{f}</>;
  return <>{highlightParts(v).map((t, i) => (i % 2 ? <em key={i}>{t}</em> : t))}</>;
}
