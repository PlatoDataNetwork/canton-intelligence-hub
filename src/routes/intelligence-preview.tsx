import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { feedSlug as slugOf } from "@/lib/feed-slug";
import SNAPSHOT from "@/data/intel-snapshot.json";
import "@/intel-preview/intel-preview.css";

export const Route = createFileRoute("/intelligence-preview")({
  head: () => meta("Intelligence Redesign Preview — Canton Open Intelligence", "Design preview of a new Canton Intelligence layout: lead story, source filters and a daily signal stream."),
  component: Preview,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
const KIND: Record<string, string> = { github: "GitHub", muse: "Briefing", search: "Feed", site: "Website", web: "Website" };
const dateOf = (i: Item) => i.published_at || i.fetched_at || "";
const dayLabel = (d: string) => { const t = new Date(d); return isNaN(+t) ? "Undated" : t.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }); };
const timeLabel = (d: string) => { const t = new Date(d); return isNaN(+t) ? "" : t.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };

function Preview() {
  const [items, setItems] = useState<Item[]>(SNAPSHOT as Item[]);
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"list" | "grid">("list");
  const PER = 24;
  useEffect(() => setPage(1), [kind, q]);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (d.items?.length) setItems(d.items); }).catch(() => {});
  }, []);
  const sorted = useMemo(() => [...items].sort((a, b) => dateOf(b).localeCompare(dateOf(a))), [items]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; sorted.forEach((i) => { c[i.source_type] = (c[i.source_type] || 0) + 1; }); return c; }, [sorted]);
  const filtered = useMemo(() => sorted.filter((i) => (kind === "all" || i.source_type === kind) && (!q || (i.title + " " + (i.description || "") + " " + (i.host || "")).toLowerCase().includes(q.toLowerCase()))), [sorted, kind, q]);
  const [lead, ...rest] = filtered;
  const side = rest.slice(0, 3);
  const all = rest.slice(3);
  const pages = Math.max(1, Math.ceil(all.length / PER));
  const stream = all.slice((page - 1) * PER, page * PER);
  const go = (n: number) => { setPage(n); document.querySelector(".ipv-chips")?.scrollIntoView({ behavior: "smooth" }); };
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const groups = useMemo(() => { const m = new Map<string, Item[]>(); stream.forEach((i) => { const k = dayLabel(dateOf(i)); m.set(k, [...(m.get(k) || []), i]); }); return [...m]; }, [stream]);
  const sources = new Set(sorted.map((i) => i.host)).size;
  const week = sorted.filter((i) => Date.now() - +new Date(dateOf(i)) < 7 * 864e5).length;
  const href = (i: Item) => `/intelligence/${slugOf(i.title)}`;

  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Intelligence · Design preview</div>
        <h1 className="site-h1">Canton <em>Signals.</em></h1>
        <p className="site-p">What Canton companies shipped, said and published, sorted by day.</p>
      </section>
      <div className="ipv">
        <div className="ipv-note">Preview only. The live Intelligence page is unchanged.</div>
        <div className="ipv-stats">
          <div className="ipv-stat"><b>{sorted.length}</b><span>Signals</span></div>
          <div className="ipv-stat"><b>{week}</b><span>This week</span></div>
          <div className="ipv-stat"><b>{sources}</b><span>Sources</span></div>
          <div className="ipv-stat"><b>{counts["github"] || 0}</b><span>Code updates</span></div>
        </div>
        <div className="ipv-chips">
          <button className="ipv-chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>All<i>{sorted.length}</i></button>
          {Object.entries(counts).map(([k, n]) => (
            <button key={k} className="ipv-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND[k] || k}<i>{n}</i></button>
          ))}
          <div className="ipv-views"><button className="ipv-chip" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button><button className="ipv-chip" aria-pressed={view === "grid"} onClick={() => setView("grid")}>Grid</button></div>
          <input className="ipv-search" placeholder="Search signals…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search signals" />
        </div>
        {lead && (
          <div className="ipv-top">
            <a className="ipv-lead" href={href(lead)}>
              <div className="ipv-meta"><span className="ipv-tag">Top signal</span><span>{KIND[lead.source_type] || lead.source_type}</span><span>{lead.host}</span></div>
              <h2>{lead.title}</h2>
              <p>{lead.description}</p>
              <div className="ipv-meta" style={{ marginTop: 18 }}>{dayLabel(dateOf(lead))}</div>
            </a>
            <div className="ipv-side">
              {side.map((i) => (
                <a key={i.id} href={href(i)}>
                  <div className="ipv-meta"><span className="ipv-tag">{KIND[i.source_type] || i.source_type}</span><span>{i.host}</span></div>
                  <h3>{i.title}</h3>
                </a>
              ))}
            </div>
          </div>
        )}
        {groups.map(([day, list]) => (
          <div key={day}>
            <div className="ipv-day">{day}</div>
            <div className={view === "grid" ? "ipv-grid" : ""}>{list.map((i) => (
              <a key={i.id} className="ipv-row" href={href(i)}>
                <time>{timeLabel(dateOf(i))}</time>
                <div><div className="ipv-meta" style={{ marginBottom: 6 }}><span className="ipv-tag">{KIND[i.source_type] || i.source_type}</span></div><h4>{i.title}</h4><p>{i.description}</p></div>
                <span className="ipv-src">{i.host}</span>
              </a>
            ))}</div>
          </div>
        ))}
        {pages > 1 && (
          <nav className="ipv-pages" aria-label="Pages">
            <button className="ipv-chip" disabled={page === 1} onClick={() => go(page - 1)}>‹ Prev</button>
            {nums.map((n, k) => (<span key={n} style={{ display: "contents" }}>{k > 0 && n - nums[k - 1]! > 1 && <span className="ipv-gap">…</span>}<button className="ipv-chip" aria-pressed={n === page} aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</button></span>))}
            <button className="ipv-chip" disabled={page === pages} onClick={() => go(page + 1)}>Next ›</button>
          </nav>
        )}
        {!lead && <p className="site-p">No signals match.</p>}
      </div>
    </SiteLayout>
  );
}
