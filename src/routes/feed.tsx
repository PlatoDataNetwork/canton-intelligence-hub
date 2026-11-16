import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

import artAsset from "@/assets/infiniti-android.jpg.asset.json";
const TINTS = ["#FAFAFA", "#9A9A9A", "#3FD68B", "#FF5A47"];
function Art({ id }: { id: string }) {
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) | 0;
  const c = TINTS[Math.abs(h) % TINTS.length];
  return (
    <div className="fd-art" aria-hidden="true">
      <img src={artAsset.url} alt="" loading="lazy" decoding="async" />
      <i style={{ backgroundColor: c, mixBlendMode: "color" }} />
      <i style={{ backgroundColor: c, mixBlendMode: "soft-light" }} />
    </div>
  );
}

export const Route = createFileRoute("/feed")({
  head: () => meta("Feed — Canton Open Intelligence", "The Canton Signal Feed: the latest news from Canton Network companies, their websites and their public code."),
  component: Feed,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; project_ids?: string[] };
type RegProject = { id: string; name: string; website?: string | undefined };

const KIND: Record<string, string> = { github: "GitHub", muse: "Infiniti Briefing", search: "News", site: "Website", web: "Web" };
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { canonStory } from "@/lib/feed-total";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

const PER = 24;
const SPAN: Record<string, number> = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 };
const TOPICS = ["Ecosystem", "Product", "Partnerships", "Funding", "Regulation", "Security"];
// Same topic detection as the dashboard Signal Feed.
const topicOf = (i: Item) => {
  const t = `${i.title} ${i.description || ""}`.toLowerCase();
  if (/sec\b|regulat|commodity|compliance|legal|policy/.test(t)) return "Regulation";
  if (/partner|collaborat|integrat|joins|adopt/.test(t)) return "Partnerships";
  if (/hack|exploit|security|outage|vulnerab|risk/.test(t)) return "Security";
  if (/fund|raise|invest|grant|valuation|acqui/.test(t)) return "Funding";
  if (/launch|release|product|mainnet|pilot|deploy|upgrade|ship/.test(t)) return "Product";
  return "Ecosystem";
};

function Feed() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState(false);
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [project, setProject] = useState("");
  const [topic, setTopic] = useState("");
  const [regProjects, setRegProjects] = useState<RegProject[]>([]);
  const [time, setTime] = useState("");
  const [sort, setSort] = useState("new");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  useEffect(() => {
    // Saved stories plus official registry news, one entry per story (same total as the Signal Feed).
    const synced = fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items || []) as Item[]);
    const official = fetch("/canton/data/registry.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => {
      setRegProjects(((d.projects || []) as RegProject[]).map((p) => ({ id: p.id, name: p.name, website: p.website })));
      return ((d.news || []) as { url: string; title: string; published?: string; fetched_at?: string; projects?: { id: string }[] }[]).map((n): Item => {
        let host = ""; try { host = new URL(n.url).hostname.replace(/^www\./, ""); } catch { /* keep blank */ }
        return { id: n.url, url: n.url, title: n.title, description: null, host, source_type: "site", published_at: n.published || null, fetched_at: n.fetched_at || null, project_ids: (n.projects || []).map((p) => p.id) };
      });
    });
    Promise.all([synced, official]).then(([a, b]) => {
      const seen = new Set<string>();
      setItems([...a, ...b].filter((i) => /^https:\/\//i.test(i.url) && i.title?.trim() && !seen.has(canonStory(i.url)) && !!seen.add(canonStory(i.url))));
    }).catch(() => setErr(true));
  }, []);
  useEffect(() => { const v = localStorage.getItem("feed-view"); if (v === "list" || v === "grid") setView(v); }, []);
  const pickView = (v: "grid" | "list") => { setView(v); localStorage.setItem("feed-view", v); };
  const kinds = useMemo(() => [...new Set((items || []).map((i) => i.source_type))], [items]);
  const names = useMemo(() => new Map(regProjects.map((p) => [p.id, p.name])), [regProjects]);
  // Same source options as the dashboard Signal Feed: registry websites, then GitHub repositories.
  const webProjects = useMemo(() => regProjects.filter((p) => p.website).sort((a, b) => a.name.localeCompare(b.name)), [regProjects]);
  const ghProjects = useMemo(() => {
    const ids = new Set((items || []).filter((i) => i.source_type === "github").flatMap((i) => i.project_ids || []));
    return [...ids].filter((id) => names.has(id)).map((id) => ({ id, name: names.get(id)! })).sort((a, b) => a.name.localeCompare(b.name));
  }, [items, names]);
  const itemProjects = useMemo(() => {
    const ids = [...new Set((items || []).flatMap((i) => i.project_ids || []))].filter((id) => names.has(id));
    return ids.sort((a, b) => names.get(a)!.localeCompare(names.get(b)!));
  }, [items, names]);
  const when = (i: Item) => Date.parse(i.published_at || i.fetched_at || "") || 0;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase(), now = Date.now(), span = SPAN[time];
    const r = (items || []).filter((i) => {
      if (kind && i.source_type !== kind) return false;
      if (source) {
        const [sk = "", sv = ""] = source.split(":"), gh = i.source_type === "github";
        if (sk === "type" && (sv === "github") !== gh) return false;
        if (sk === "gh" && !(gh && (i.project_ids || []).includes(sv))) return false;
        if (sk === "web" && (gh || !(i.project_ids || []).includes(sv))) return false;
        if (sk === "host" && i.host !== sv) return false;
      }
      if (project === "__network" && (i.project_ids || []).length) return false;
      if (project && project !== "__network" && !(i.project_ids || []).includes(project)) return false;
      if (topic && topicOf(i) !== topic) return false;
      if (span && (!when(i) || now - when(i) > span)) return false;
      return !t || `${i.title} ${i.description || ""} ${i.host || ""} ${(i.project_ids || []).map((id) => names.get(id) || "").join(" ")}`.toLowerCase().includes(t);
    });
    return r.sort((a, b) => (sort === "old" ? when(a) - when(b) : sort === "az" ? a.title.localeCompare(b.title) : when(b) - when(a)));
  }, [items, kind, source, project, topic, time, q, sort, names]);
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PER, cur * PER);
  const reset = () => { setQ(""); setKind(""); setSource(""); setProject(""); setTopic(""); setTime(""); setSort("new"); setPage(1); };
  const go = (n: number) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const nums: (number | "…")[] = [];
  for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - cur) <= 1) nums.push(n); else if (nums[nums.length - 1] !== "…") nums.push("…");
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Feed</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Canton signals,<br /><em>as they happen.</em></h1>
        <p className="site-p">The latest from Canton companies, their websites and their public code, free for everyone.</p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        <div className="fd-bar">
          <input className="fd-search" type="search" placeholder="Search headlines, companies or sources" value={q} aria-label="Search signals" onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="fd-sel" aria-label="Filter by source" value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}>
            <option value="">All sources</option>
            <option value="type:web">All websites & news</option>
            <option value="type:github">All GitHub activity</option>
            <option value="host:canton.network">Canton Network</option>
            <optgroup label="Registry websites">
              {webProjects.map((p) => <option key={p.id} value={`web:${p.id}`}>{p.name}</option>)}
            </optgroup>
            <optgroup label="GitHub repositories">
              {ghProjects.map((p) => <option key={p.id} value={`gh:${p.id}`}>{p.name} — GitHub</option>)}
            </optgroup>
          </select>
          <select className="fd-sel" aria-label="Filter by registry company" value={project} onChange={(e) => { setProject(e.target.value); setPage(1); }}>
            <option value="">Registry</option>
            <option value="__network">Canton</option>
            {itemProjects.map((id) => <option key={id} value={id}>{names.get(id)}</option>)}
          </select>
          <select className="fd-sel" aria-label="Filter by topic" value={topic} onChange={(e) => { setTopic(e.target.value); setPage(1); }}>
            <option value="">All topics</option>
            {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select className="fd-sel" aria-label="Filter by time" value={time} onChange={(e) => { setTime(e.target.value); setPage(1); }}>
            <option value="">Any time</option><option value="day">Last 24 hours</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option>
          </select>
          <select className="fd-sel" aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">Title A–Z</option>
          </select>
          <div className="fd-toggle" role="group" aria-label="Layout">
            <button type="button" className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} aria-label="Grid view" title="Grid view" onClick={() => pickView("grid")}><LayoutGrid size={16} /></button>
            <button type="button" className={view === "list" ? "on" : ""} aria-pressed={view === "list"} aria-label="List view" title="List view" onClick={() => pickView("list")}><List size={16} /></button>
          </div>
        </div>
        {kinds.length > 1 && (
          <div className="fd-kinds" style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 0" }}>
            {["", ...kinds].map((k) => (
              <button key={k || "all"} type="button" className={`site-pill${kind === k ? " active" : ""}`} style={kind === k ? { borderColor: "var(--s-accent)" } : undefined} onClick={() => { setKind(k); setPage(1); }}>
                {k ? KIND[k] || k : "All"}
              </button>
            ))}
          </div>
        )}
        {items && (
          <div className="fd-count">
            <span>{shown.length ? `Showing ${(cur - 1) * PER + 1}–${Math.min(cur * PER, shown.length)} of ${shown.length} signals` : "No signals match these filters"}</span>
            {(q || kind || source || project || topic || time || sort !== "new") && <button type="button" className="fd-clear" onClick={reset}>Clear filters</button>}
          </div>
        )}
        {err && <p className="site-p">The feed is unavailable right now. Please try again shortly.</p>}
        {!items && !err && <p className="site-p">Loading signals…</p>}
        <div className={view === "list" ? "fd-list" : "site-grid fd-grid"}>
          {slice.map((i) => (
            <a className="site-card" key={i.id} href={`/feed/${slugOf(i.title)}`}>
              <Art id={String(i.id)} />
              <span className="site-kind">{KIND[i.source_type] || i.source_type} · {fmt(i.published_at || i.fetched_at)}</span>
              <h3>{i.title}</h3>
              {i.description && <p>{i.description.length > 180 ? i.description.slice(0, 177) + "…" : i.description}</p>}
              <span className="site-read">{i.host ? `${i.host} · ` : ""}Read →</span>
            </a>
          ))}
        </div>
        {pages > 1 && (
          <nav className="fd-pages" aria-label="Pages">
            <button type="button" disabled={cur === 1} onClick={() => go(cur - 1)}>← Prev</button>
            {nums.map((n, k) => n === "…" ? <span key={"e" + k}>…</span> : <button type="button" key={n} className={n === cur ? "on" : ""} aria-current={n === cur ? "page" : undefined} onClick={() => go(n)}>{n}</button>)}
            <button type="button" disabled={cur === pages} onClick={() => go(cur + 1)}>Next →</button>
          </nav>
        )}
      </section>
    </SiteLayout>
  );
}
