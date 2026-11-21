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
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => { if (d.items?.length) setItems(d.items); }).catch(() => {});
  }, []);
  const sorted = useMemo(() => [...items].sort((a, b) => dateOf(b).localeCompare(dateOf(a))), [items]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; sorted.forEach((i) => { c[i.source_type] = (c[i.source_type] || 0) + 1; }); return c; }, [sorted]);
  const filtered = useMemo(() => sorted.filter((i) => (kind === "all" || i.source_type === kind) && (!q || (i.title + " " + (i.description || "") + " " + (i.host || "")).toLowerCase().includes(q.toLowerCase()))), [sorted, kind, q]);
  const [lead, ...rest] = filtered;
  const side = rest.slice(0, 3);
  const stream = rest.slice(3, 3 + limit);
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
            {list.map((i) => (
              <a key={i.id} className="ipv-row" href={href(i)}>
                <time>{timeLabel(dateOf(i))}</time>
                <div><div className="ipv-meta" style={{ marginBottom: 6 }}><span className="ipv-tag">{KIND[i.source_type] || i.source_type}</span></div><h4>{i.title}</h4><p>{i.description}</p></div>
                <span className="ipv-src">{i.host}</span>
              </a>
            ))}
          </div>
        ))}
        {rest.length > 3 + limit && <button className="ipv-chip ipv-more" onClick={() => setLimit((l) => l + 30)}>Load more</button>}
        {!lead && <p className="site-p">No signals match.</p>}
      </div>
    </SiteLayout>
  );
}
