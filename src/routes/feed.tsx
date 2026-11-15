import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/feed")({
  head: () => meta("Feed — Canton Open Intelligence", "The Canton Signal Feed: the latest news from Canton Network companies, their websites and their public code."),
  component: Feed,
});

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const KIND: Record<string, string> = { github: "GitHub", muse: "INFINITI BRIEFING", search: "News", site: "Website" };
const slugOf = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/, "") || "story";
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "Date unavailable");

function Feed() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState(false);
  const [kind, setKind] = useState("");
  const [count, setCount] = useState(36);
  useEffect(() => {
    fetch("/api/public/feed-items").then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setItems(d.items || [])).catch(() => setErr(true));
  }, []);
  const kinds = useMemo(() => [...new Set((items || []).map((i) => i.source_type))], [items]);
  const shown = (items || []).filter((i) => !kind || i.source_type === kind);
  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Feed</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>Canton signals,<br /><em>as they happen.</em></h1>
        <p className="site-p">The latest from Canton companies, their websites and their public code, free for everyone.</p>
      </section>
      <section className="site-sec" style={{ paddingTop: 20 }}>
        {kinds.length > 1 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 20 }}>
            {["", ...kinds].map((k) => (
              <button key={k || "all"} type="button" className={`site-pill${kind === k ? " active" : ""}`} style={kind === k ? { borderColor: "var(--accent, currentColor)" } : undefined} onClick={() => { setKind(k); setCount(36); }}>
                {k ? KIND[k] || k : "All"}
              </button>
            ))}
          </div>
        )}
        {err && <p className="site-p">The feed is unavailable right now. Please try again shortly.</p>}
        {!items && !err && <p className="site-p">Loading signals…</p>}
        <div className="site-grid">
          {shown.slice(0, count).map((i) => (
            <a className="site-card" key={i.id} href={`/app/feed/${slugOf(i.title)}`}>
              <span className="site-kind">{KIND[i.source_type] || i.source_type} · {fmt(i.published_at || i.fetched_at)}</span>
              <h3>{i.title}</h3>
              {i.description && <p>{i.description.length > 180 ? i.description.slice(0, 177) + "…" : i.description}</p>}
              <span className="site-read">{i.host ? `${i.host} · ` : ""}Read →</span>
            </a>
          ))}
        </div>
        {shown.length > count && (
          <div style={{ textAlign: "center", marginTop: 28 }}>
            <button type="button" className="site-btn ghost" onClick={() => setCount((c) => c + 36)}>Load more</button>
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
