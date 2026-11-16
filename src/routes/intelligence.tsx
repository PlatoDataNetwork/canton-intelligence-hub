import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { getIntelligenceList } from "@/lib/intelligence/intelligence.functions";

import artUrl from "@/assets/infiniti-android-card.jpg";
const TINTS = [
  "#1E5BFF", "#18E04A", "#19D9D0", "#FF1F3D", "#2B8CFF", "#3A2BFF", "#FF2E7A", "#C8F51A",
  "#FF8A1F", "#FFC400", "#9B4DFF", "#00E08A", "#FF4DC2", "#00A3FF", "#7CFF3D", "#FF6A3D", "#00F5C4", "#B83DFF",
];
function Art({ id }: { id: string }) {
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) | 0;
  const c = TINTS[Math.abs(h) % TINTS.length];
  return (
    <div className="fd-art" aria-hidden="true">
      <img src={artUrl} alt="" loading="lazy" decoding="async" />
      <i style={{ backgroundColor: c, mixBlendMode: "color" }} />
      <i style={{ backgroundColor: c, mixBlendMode: "overlay", opacity: 0.55 }} />
    </div>
  );
}

export const Route = createFileRoute("/intelligence")({
  head: () => meta("Canton Intelligence — Canton Open Intelligence", "Canton Intelligence: an archive of every Canton signal, with news from ecosystem companies, their websites and their public code."),
  loader: () => getIntelligenceList(),
  staleTime: 60_000,
  component: Intelligence,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; project_ids?: string[] };
type RegProject = { id: string; name: string; website?: string | undefined };

const KIND: Record<string, string> = { github: "GitHub", muse: "Infiniti Briefing", search: "News", site: "Website", web: "Web" };
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { canonStory } from "@/lib/feed-total";
const fmt = (d: string | null) => {
  if (!d) return "Date unavailable";
  const t = new Date(d), z = { timeZone: "America/New_York" } as const;
  return `${t.toLocaleDateString("en-US", { ...z, month: "2-digit", day: "2-digit", year: "2-digit" })} · ${t.toLocaleTimeString("en-US", { ...z, hour: "numeric", minute: "2-digit" })} ET`;
};

const PER = 24;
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

function Intelligence() {
  const data = Route.useLoaderData();
  const items: Item[] | null = data.items;
  const err = false;
  const [kind, setKind] = useState("");
  void setKind;
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [project, setProject] = useState("");
  const [topic, setTopic] = useState("");
  const regProjects: RegProject[] = data.projects;
  const [sort, setSort] = useState("new");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  useEffect(() => { const v = localStorage.getItem("feed-view"); if (v === "list" || v === "grid") setView(v); }, []);
  const pickView = (v: "grid" | "list") => { setView(v); localStorage.setItem("feed-view", v); };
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
    const t = q.trim().toLowerCase();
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
      return !t || `${i.title} ${i.description || ""} ${i.host || ""} ${(i.project_ids || []).map((id) => names.get(id) || "").join(" ")}`.toLowerCase().includes(t);
    });
    return r.sort((a, b) => (sort === "old" ? when(a) - when(b) : sort === "az" ? a.title.localeCompare(b.title) : when(b) - when(a)));
  }, [items, kind, source, project, topic, q, sort, names]);
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PER, cur * PER);
  const reset = () => { setQ(""); setKind(""); setSource(""); setProject(""); setTopic(""); setSort("new"); setPage(1); };
  const go = (n: number) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const nums: (number | "…")[] = [];
  for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - cur) <= 1) nums.push(n); else if (nums[nums.length - 1] !== "…") nums.push("…");
  return (
    <SiteLayout>
      <section className="site-page-head ig-head">
        <a className="ig-back" href="/">‹ Canton home</a>
        <h1 className="ig-h1">Canton Intelligence.</h1>
        <p className="site-p">Every Canton signal in one archive: ecosystem companies, their websites and their public code.</p>
      </section>
      <section className="site-sec ig" style={{ paddingTop: 20 }}>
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
          <select className="fd-sel" aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">Title A–Z</option>
          </select>
          <div className="fd-toggle" role="group" aria-label="Layout">
            <button type="button" className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} aria-label="Grid view" title="Grid view" onClick={() => pickView("grid")}><LayoutGrid size={16} /></button>
            <button type="button" className={view === "list" ? "on" : ""} aria-pressed={view === "list"} aria-label="List view" title="List view" onClick={() => pickView("list")}><List size={16} /></button>
          </div>
        </div>
        {items && (
          <div className="fd-count ig-arch">
            <span className="ig-eyebrow">Intelligence archive</span>
            <span>{shown.length ? `Showing ${(cur - 1) * PER + 1}–${Math.min(cur * PER, shown.length)} of ${shown.length} signals` : "No signals match these filters"}</span>
            {(q || kind || source || project || topic || sort !== "new") && <button type="button" className="fd-clear" onClick={reset}>Clear filters</button>}
          </div>
        )}
        {err && <p className="site-p">The feed is unavailable right now. Please try again shortly.</p>}
        {!items && !err && <p className="site-p">Loading signals…</p>}
        <div className={view === "list" ? "fd-list" : "site-grid fd-grid"}>
          {slice.map((i) => (
            <a className="site-card" key={i.id} href={`/intelligence/${slugOf(i.title)}`}>
              <Art id={String(i.id)} />
              <span className="ig-row"><span>Canton Feed</span><span>{KIND[i.source_type] || i.source_type}</span></span>
              <h3>{i.title}</h3>
              {i.description && <p>{i.description.length > 180 ? i.description.slice(0, 177) + "…" : i.description}</p>}
              <span className="ig-row ig-foot"><span>Canton Intelligence</span><span>{fmt(i.published_at || i.fetched_at)}</span></span>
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
