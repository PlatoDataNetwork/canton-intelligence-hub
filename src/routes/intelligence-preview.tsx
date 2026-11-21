import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { feedSlug as slugOf } from "@/lib/feed-slug";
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
const short = (d: string) => { const t = new Date(d); return isNaN(+t) ? "" : t.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const PER = 24;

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
  const [lead, ...rest] = page === 1 ? shown : [];
  const body = page === 1 ? rest.slice(2) : shown;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const go = (n: number) => { setPage(n); document.querySelector(".ipv-main")?.scrollIntoView({ behavior: "smooth" }); };
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const active = kinds.length + hosts.length + (range !== "all" ? 1 : 0) + (from || to ? 1 : 0) + (q ? 1 : 0);
  const reset = () => { setKinds([]); setHosts([]); setRange("all"); setFrom(""); setTo(""); setQ(""); };
  const week = items.filter((i) => Date.now() - +new Date(dateOf(i)) < 7 * 864e5).length;
  const href = (i: Item) => `/intelligence/${slugOf(i.title)}`;
  const Meta = ({ i }: { i: Item }) => (
    <div className="ipv-meta"><span className="ipv-tag">{KIND[i.source_type] || i.source_type}</span><span className="ipv-host">{i.host}</span><span className="ipv-dot">·</span><span>{short(dateOf(i))}</span></div>
  );

  return (
    <SiteLayout>
      <div className="ipv">
        <header className="ipv-head">
          <div>
            <div className="site-eyebrow">Intelligence · Design preview</div>
            <h1 className="ipv-h1">Canton <em>Signals.</em></h1>
            <p className="ipv-sub">What Canton companies shipped, said and published. Live page unchanged.</p>
          </div>
          <div className="ipv-stats">
            <div><b>{items.length}</b><span>Signals</span></div>
            <div><b>{week}</b><span>This week</span></div>
            <div><b>{hostCounts.length}</b><span>Sources</span></div>
          </div>
        </header>

        <div className="ipv-layout">
          <aside className="ipv-filters" aria-label="Filters">
            <div className="ipv-fhead"><b>Filters{active ? ` (${active})` : ""}</b>{active > 0 && <button className="ipv-link" onClick={reset}>Clear all</button>}</div>
            <label className="ipv-f"><span>Search</span><input className="ipv-in" placeholder="Keyword, company…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <div className="ipv-f"><span>View</span>
              <div className="ipv-seg">{(["grid", "list"] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === "grid" ? "▦ Grid" : "☰ List"}</button>)}</div>
            </div>
            <label className="ipv-f"><span>Sort</span>
              <select className="ipv-in" value={sort} onChange={(e) => setSort(e.target.value as "new" | "old")}><option value="new">Newest first</option><option value="old">Oldest first</option></select>
            </label>
            <div className="ipv-f"><span>Type</span>
              {kindCounts.map(([k, n]) => (
                <label key={k} className="ipv-check"><input type="checkbox" checked={kinds.includes(k)} onChange={() => toggle(kinds, setKinds, k)} /><em>{KIND[k] || k}</em><i>{n}</i></label>
              ))}
            </div>
            <div className="ipv-f"><span>Date</span>
              <select className="ipv-in" value={range} onChange={(e) => { setRange(e.target.value); setFrom(""); setTo(""); }}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              <div className="ipv-dates"><input type="date" className="ipv-in" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" /><input type="date" className="ipv-in" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" /></div>
            </div>
            <div className="ipv-f"><span>Sources{hosts.length ? ` (${hosts.length})` : ""}</span>
              <input className="ipv-in" placeholder="Find a source…" value={hostQ} onChange={(e) => setHostQ(e.target.value)} />
              <div className="ipv-hosts">
                {hostCounts.filter(([h]) => h.toLowerCase().includes(hostQ.toLowerCase())).slice(0, 60).map(([h, n]) => (
                  <label key={h} className="ipv-check"><input type="checkbox" checked={hosts.includes(h)} onChange={() => toggle(hosts, setHosts, h)} /><em>{h}</em><i>{n}</i></label>
                ))}
              </div>
            </div>
          </aside>

          <main className="ipv-main">
            <div className="ipv-bar">
              <span><b>{filtered.length}</b> signals{active ? " match your filters" : ""}</span>
              <span>Page {page} of {pages}</span>
            </div>
            {lead && (
              <div className="ipv-top">
                <a className="ipv-lead" href={href(lead)}>
                  <Meta i={lead} />
                  <h2>{lead.title}</h2>
                  <p>{lead.description}</p>
                </a>
                <div className="ipv-side">
                  {rest.slice(0, 2).map((i) => (
                    <a key={i.id} href={href(i)}><Meta i={i} /><h3>{i.title}</h3><p>{i.description}</p></a>
                  ))}
                </div>
              </div>
            )}
            <div className={view === "grid" ? "ipv-grid" : "ipv-list"}>
              {body.map((i) => (
                <a key={i.id} className="ipv-card" href={href(i)}>
                  <Meta i={i} />
                  <h4>{i.title}</h4>
                  <p>{i.description}</p>
                </a>
              ))}
            </div>
            {!filtered.length && <div className="ipv-empty">No signals match. <button className="ipv-link" onClick={reset}>Clear filters</button></div>}
            {pages > 1 && (
              <nav className="ipv-pages" aria-label="Pages">
                <button disabled={page === 1} onClick={() => go(page - 1)}>‹ Prev</button>
                {nums.map((n, k) => (<span key={n} style={{ display: "contents" }}>{k > 0 && n - nums[k - 1]! > 1 && <span className="ipv-gap">…</span>}<button aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</button></span>))}
                <button disabled={page === pages} onClick={() => go(page + 1)}>Next ›</button>
              </nav>
            )}
          </main>
        </div>
      </div>
    </SiteLayout>
  );
}
