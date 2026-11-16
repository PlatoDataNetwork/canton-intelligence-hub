import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const KIND: Record<string, string> = { github: "GitHub", muse: "Infiniti Briefing", search: "News", site: "Website", web: "Web" };
import { feedSlug as slugOf } from "@/lib/feed-slug";
import { canonStory } from "@/lib/feed-total";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

const PER = 24;
const SPAN: Record<string, number> = { day: 864e5, week: 7 * 864e5, month: 30 * 864e5 };

function Feed() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState(false);
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [host, setHost] = useState("");
  const [time, setTime] = useState("");
  const [sort, setSort] = useState("new");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  useEffect(() => {
    // Saved stories plus official registry news, one entry per story (same total as the Signal Feed).
    const synced = fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => (d.items || []) as Item[]);
    const official = fetch("/canton/data/registry.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => ((d.news || []) as { url: string; title: string; published?: string; fetched_at?: string }[]).map((n): Item => {
      let host = ""; try { host = new URL(n.url).hostname.replace(/^www\./, ""); } catch { /* keep blank */ }
      return { id: n.url, url: n.url, title: n.title, description: null, host, source_type: "site", published_at: n.published || null, fetched_at: n.fetched_at || null };
    }));
    Promise.all([synced, official]).then(([a, b]) => {
      const seen = new Set<string>();
      setItems([...a, ...b].filter((i) => /^https:\/\//i.test(i.url) && i.title?.trim() && !seen.has(canonStory(i.url)) && !!seen.add(canonStory(i.url))));
    }).catch(() => setErr(true));
  }, []);
  useEffect(() => { const v = localStorage.getItem("feed-view"); if (v === "list" || v === "grid") setView(v); }, []);
  const pickView = (v: "grid" | "list") => { setView(v); localStorage.setItem("feed-view", v); };
  const kinds = useMemo(() => [...new Set((items || []).map((i) => i.source_type))], [items]);
  const hosts = useMemo(() => {
    const c = new Map<string, number>();
    (items || []).forEach((i) => i.host && c.set(i.host, (c.get(i.host) || 0) + 1));
    return [...c].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);
  const when = (i: Item) => Date.parse(i.published_at || i.fetched_at || "") || 0;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase(), now = Date.now(), span = SPAN[time];
    const r = (items || []).filter((i) =>
      (!kind || i.source_type === kind) && (!host || i.host === host) &&
      (!span || (when(i) && now - when(i) <= span)) &&
      (!t || `${i.title} ${i.description || ""} ${i.host || ""}`.toLowerCase().includes(t)));
    return r.sort((a, b) => (sort === "old" ? when(a) - when(b) : sort === "az" ? a.title.localeCompare(b.title) : when(b) - when(a)));
  }, [items, kind, host, time, q, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const cur = Math.min(page, pages);
  const slice = shown.slice((cur - 1) * PER, cur * PER);
  const reset = () => { setQ(""); setKind(""); setHost(""); setTime(""); setSort("new"); setPage(1); };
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
          <select className="fd-sel" aria-label="Filter by source website" value={host} onChange={(e) => { setHost(e.target.value); setPage(1); }}>
            <option value="">All websites</option>
            {hosts.map(([h, n]) => <option key={h} value={h}>{h} ({n})</option>)}
          </select>
          <select className="fd-sel" aria-label="Filter by time" value={time} onChange={(e) => { setTime(e.target.value); setPage(1); }}>
            <option value="">Any time</option><option value="day">Last 24 hours</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option>
          </select>
          <select className="fd-sel" aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">Title A–Z</option>
          </select>
          <div className="fd-toggle" role="group" aria-label="Layout">
            <button type="button" className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} onClick={() => pickView("grid")}>Grid</button>
            <button type="button" className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => pickView("list")}>List</button>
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
            {(q || kind || host || time || sort !== "new") && <button type="button" className="fd-clear" onClick={reset}>Clear filters</button>}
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
