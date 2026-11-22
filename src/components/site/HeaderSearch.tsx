import { useEffect, useRef, useState } from "react";
import { Search, ArrowRight, CornerDownLeft } from "lucide-react";
import { algoliaQuery, hitHref, type AlgoliaHit } from "@/lib/algolia";

type Group = { key: string; label: string; items: AlgoliaHit[] };
const ORDER: [string, string][] = [
  ["page", "Pages"],
  ["project", "Projects"],
  ["story", "Intelligence"],
  ["research", "Research"],
  ["repo", "Repositories"],
  ["news", "News"],
];

function groupHits(hits: AlgoliaHit[]): Group[] {
  const by: Record<string, AlgoliaHit[]> = {};
  for (const h of hits) {
    const k = String(h.type ?? "");
    if (!by[k]) by[k] = [];
    by[k].push(h);
  }
  return ORDER.filter(([k]) => by[k]?.length).map(([k, label]) => ({ key: k, label, items: by[k] ?? [] }));
}

/** Algolia-powered search box for the public site header, branded with the site theme. */
export function HeaderSearch({ fullWidth = false }: { fullWidth?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<AlgoliaHit[]>([]);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      setLoading(false);
      setActive(-1);
      return;
    }
    setLoading(true);
    const id = ++seq.current;
    const t = setTimeout(() => {
      algoliaQuery({
        query: term,
        hitsPerPage: 12,
        attributesToRetrieve: ["type", "name", "desc", "kind", "published", "stars", "href", "external"],
        attributesToHighlight: ["name", "desc"],
      })
        .then((j) => {
          if (id !== seq.current) return;
          setHits(j.hits);
          setActive(-1);
          setLoading(false);
        })
        .catch(() => {
          if (id !== seq.current) return;
          setHits([]);
          setLoading(false);
        });
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const groups = groupHits(hits);
  const flat = groups.flatMap((g) => g.items);
  const showPanel = open && q.trim().length >= 2;

  const go = (h: AlgoliaHit) => {
    const { to, external } = hitHref(h);
    setOpen(false);
    setQ("");
    if (external) window.open(to, "_blank", "noopener,noreferrer");
    else window.location.assign(to);
  };

  const seeAll = () => {
    const term = q.trim();
    if (!term) return;
    setOpen(false);
    setQ("");
    window.location.assign(`/app/search?q=${encodeURIComponent(term)}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      (e.target as HTMLElement).blur();
      return;
    }
    if (!showPanel) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const h = active >= 0 ? flat[active] : undefined;
      if (h) go(h);
      else seeAll();
    }
  };

  let rowIndex = -1;

  return (
    <div className={`site-search${fullWidth ? " full" : ""}`} ref={rootRef} role="search">
      <Search size={15} className="site-search-icon" aria-hidden="true" />
      <input
        type="search"
        value={q}
        placeholder="Search projects, research, news…"
        aria-label="Search Canton Signals"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
      />
      {showPanel && (
        <div className="site-search-panel" role="listbox" aria-label="Search results">
          {loading && <div className="site-search-note">Searching…</div>}
          {!loading && flat.length === 0 && (
            <div className="site-search-note">
              No matches for “{q.trim()}”. <button type="button" onClick={seeAll}>Try the full search →</button>
            </div>
          )}
          {!loading &&
            groups.map((g) => (
              <div key={g.key} className="site-search-group">
                <div className="site-search-group-label">{g.label}</div>
                {g.items.map((h) => {
                  rowIndex += 1;
                  const i = rowIndex;
                  const name = h._highlightResult?.name?.value ?? String(h.name ?? "");
                  const desc = h._highlightResult?.desc?.value ?? String(h.desc ?? "");
                  return (
                    <button
                      key={h.objectID}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      className={`site-search-hit${i === active ? " on" : ""}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(h)}
                    >
                      <span className="site-search-hit-name" dangerouslySetInnerHTML={{ __html: name }} />
                      {desc && <span className="site-search-hit-desc" dangerouslySetInnerHTML={{ __html: desc }} />}
                      <span className="site-search-hit-meta">
                        {g.key === "repo" && h.stars ? `${h.stars.toLocaleString()} ★` : h.kind ? h.kind.replace(/_/g, " ") : ""}
                        <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          {!loading && flat.length > 0 && (
            <button type="button" className="site-search-all" onClick={seeAll}>
              See all results for “{q.trim()}” <CornerDownLeft size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
