import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, getRouteApi } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/site/PageHeader";
import { KitSelect } from "@/components/ui/kit-select";
import { longDate, type BriefingRow } from "./build";
import { SORTS, browseSearch, categoryCounts, categoryGroups, filterRows, leadRows, neighbours, readSort, searchRows, sortRows, type BrowseSearch } from "./browse";
import { CompanyRail, Logo, ONE, useMedia } from "./BriefingRail";
import "./briefings.css";

const route = getRouteApi("/_dashboard/infiniti/signals/research/briefing/");
type Open = (slug: string, from: HTMLElement) => void;

/** A real link to the full briefing: search engines, new-tab clicks and no-JavaScript follow it. Only a plain left click opens the panel instead. */
function Card({ r, kind, selected, onOpen }: { r: BriefingRow; kind: "card" | "lead" | "side"; selected: boolean; onOpen: Open }) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); onOpen(r.slug, e.currentTarget); };
  const h = r.headline, when = h?.date ? longDate(h.date) : "";
  return <Link to={ONE} params={{ company: r.slug }} preload={false} className={`bfx-card bfx-${kind}`} data-bf-card={r.slug} aria-current={selected ? "true" : undefined} onClick={click}>
    <span className="bfx-who"><Logo src={r.logo} name={r.name} eager={kind !== "card"} /><span><b>{r.name}</b><small>{r.category}</small></span></span>
    {kind === "card" ? <>
      {r.line && <span className="bfx-line">{r.line}</span>}
      {h && <span className="bfx-news"><span>{h.title}</span>{when && <time dateTime={h.date}>{when}</time>}</span>}
      {r.roles.length > 0 && <span className="bfx-roles">{r.roles.slice(0, 2).map((x) => <i key={x}>{x}</i>)}</span>}
    </> : h && <><span className="bfx-title">{h.title}</span><span className="bfx-meta">{[h.source, when].filter(Boolean).join(" · ")}</span></>}
  </Link>;
}

export function BriefingIndex({ rows }: { rows: BriefingRow[] }) {
  const search = route.useSearch(), navigate = route.useNavigate();
  const go = (patch: BrowseSearch, replace: boolean) => void navigate({ to: ".", search: (prev) => browseSearch({ ...prev, ...patch }), replace, resetScroll: false });
  const groups = useMemo(() => categoryGroups(rows), [rows]), lead = useMemo(() => leadRows(rows), [rows]);
  const q = search.q ?? "", sort = readSort(search.sort), cat = search.cat && (groups.chips.includes(search.cat) || groups.more.includes(search.cat)) ? search.cat : "";
  const [text, setText] = useState(q);
  useEffect(() => { setText((t) => (t.trim() === q.trim() ? t : q)); }, [q]);
  const found = useMemo(() => searchRows(rows, q), [rows, q]), counts = useMemo(() => categoryCounts(found), [found]);
  const shown = useMemo(() => sortRows(filterRows(rows, q, cat), sort), [rows, q, cat, sort]);
  const selected = rows.find((r) => r.slug === search.company) ?? null, slug = selected?.slug ?? "";
  const modal = useMedia("(max-width:1279px)"), around = neighbours(shown, slug);

  // Focus goes back to the card that opened the panel, however it was closed: the X, Esc, the backdrop or Back.
  const from = useRef<HTMLElement | null>(null), was = useRef(""), clicked = useRef("");
  useEffect(() => {
    if (!slug && was.current) { const card = from.current?.isConnected ? from.current : document.querySelector<HTMLElement>(`[data-bf-card="${was.current}"]`); card?.focus({ preventScroll: true }); }
    // Card clicks preserve the list; direct links and Previous/Next reveal offscreen cards only.
    if (slug && slug !== was.current && slug !== clicked.current && !modal) {
      const card = document.querySelector<HTMLElement>(`.bfx-grid [data-bf-card="${slug}"]`), rect = card?.getBoundingClientRect();
      if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) card?.scrollIntoView({ block: "nearest" });
    }
    clicked.current = "";
    was.current = slug;
  }, [slug, modal]);
  const open: Open = (next, el) => { from.current = el; if (next !== slug) { clicked.current = next; go({ company: next }, !!slug); } };
  const close = () => go({ company: "" }, true);
  useEffect(() => {
    if (!slug) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector('[role="listbox"]')) go({ company: "" }, true); };
    document.addEventListener("keydown", esc); return () => document.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const chip = (label: string, value: string, n: number) => <button type="button" key={value || "all"} className="bfx-chip" aria-pressed={cat === value} onClick={() => go({ cat: value }, true)}>{label}<span>{n}</span></button>;
  const filtering = !!q.trim() || !!cat, [first, ...rest] = lead;
  return <div className={`bf bfx${selected ? " open" : ""}`}>
    <PageHeader eyebrow="Research" primary="Company briefings" lede={`One page on each of ${rows.length} Canton companies: what it does, its role on the network and its latest coverage.`} />
    <div className="bfx-cols">
      <div className="bfx-main">
        {first && !filtering && <section className="bfx-leads" aria-labelledby="bfx-news-h"><h2 id="bfx-news-h">In the news</h2>
          <div className={`bfx-lead-grid n${lead.length}`}><Card r={first} kind="lead" selected={first.slug === slug} onOpen={open} />{rest.length > 0 && <div className="bfx-lead-side">{rest.map((r) => <Card key={r.slug} r={r} kind="side" selected={r.slug === slug} onOpen={open} />)}</div>}</div></section>}
        <div className="bfx-bar" role="search" aria-label="Find a briefing">
          <div className="bfx-bar-top">
            <label className="bfx-search"><Search size={15} aria-hidden="true" /><input type="search" value={text} placeholder="Search name, category or role" aria-label="Search companies" autoComplete="off" onChange={(e) => { setText(e.target.value); go({ q: e.target.value }, true); }} /></label>
            <KitSelect aria-label="Sort companies" value={sort} onChange={(e) => go({ sort: e.target.value }, true)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</KitSelect>
            <span className="bfx-count" role="status">{shown.length} of {rows.length}</span>
          </div>
          <div className="bfx-chips" role="group" aria-label="Category">
            {chip("All", "", found.length)}{groups.chips.map((c) => chip(c, c, counts.get(c) ?? 0))}
            {groups.more.length > 0 && <KitSelect aria-label="More categories" className={groups.more.includes(cat) ? "bfx-more on" : "bfx-more"} value={groups.more.includes(cat) ? cat : ""} onChange={(e) => go({ cat: e.target.value }, true)}>
              <option value="">More</option>{groups.more.map((c) => <option key={c} value={c}>{`${c} (${counts.get(c) ?? 0})`}</option>)}</KitSelect>}
          </div>
        </div>
        {shown.length ? <ul className="bfx-grid">{shown.map((r) => <li key={r.slug}><Card r={r} kind="card" selected={r.slug === slug} onOpen={open} /></li>)}</ul>
          : <p className="bfx-none">No company matches. <button type="button" className="bf-text" onClick={() => { setText(""); go({ q: "", cat: "" }, true); }}>Clear the search</button></p>}
        <p className="bf-foot">How the 100 were chosen: the companies in the site’s Power 25 come first. The rest score highest on directory listings, network roles, official Canton coverage, documented links and basic company facts. Products of a company already here are left out. The order is not a rating or a recommendation.</p>
      </div>
      {selected && modal && <div className="bfx-backdrop" onClick={close} aria-hidden="true" />}
      {selected && <CompanyRail row={selected} modal={modal} prev={around.prev} next={around.next} onGo={(s) => go({ company: s }, true)} onClose={close} />}
    </div>
  </div>;
}
