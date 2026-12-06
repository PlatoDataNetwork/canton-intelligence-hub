/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

// Network data story: Signal Feed flow, sources, ecosystem scale and Canton chain activity,
// read from the same public endpoints/snapshots the rest of the site uses.
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); };
const fmt = (v: any) => (typeof v === "number" && isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "—");
const compact = (v: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const TYPES: Record<string, string> = { muse: "Briefings", web: "Websites", github: "GitHub", rss: "News", intel: "Signals V2" };
const typeName = (t: string) => TYPES[t] ?? t;
const PAL = ["c1", "c2", "c3", "c4", "c5", "c6"];

export function NetworkTab() {
  const site = useQuery({ queryKey: ["net-site"], queryFn: () => get("/canton/data/site-stats.json"), staleTime: 3600_000 });
  const over = useQuery({ queryKey: ["net-over"], queryFn: () => get("/api/public/overview-stats"), staleTime: 600_000 });
  const feed = useQuery({ queryKey: ["net-feed"], queryFn: () => get("/api/public/feed-items?all=1"), staleTime: 300_000 });
  const chain = useQuery({ queryKey: ["net-chain"], queryFn: () => get("/canton/data/validators-startup.json"), staleTime: 3600_000 });
  const [off, setOff] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [win, setWin] = useState<24 | 72 | 168>(72);

  const items: any[] = feed.data?.items ?? [];
  const types = useMemo(() => {
    const m = new Map<string, number>(); for (const i of items) m.set(i.source_type, (m.get(i.source_type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const colorOf = (t: string) => PAL[Math.max(0, types.findIndex(([k]) => k === t)) % PAL.length];
  const shown = useMemo(() => {
    const cut = Date.now() - win * 3600_000;
    return items.filter((i) => !off.has(i.source_type) && i.published_at && Date.parse(i.published_at) >= cut);
  }, [items, off, win]);

  const hosts = useMemo(() => {
    const m = new Map<string, { n: number; t: string }>();
    for (const i of shown) { const h = i.source_type === "github" ? `gh/${(String(i.url).split("/")[3] ?? "github")}` : (i.host || "unknown"); const e = m.get(h) ?? { n: 0, t: i.source_type }; e.n++; m.set(h, e); }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 24);
  }, [shown]);

  const buckets = useMemo(() => {
    const step = win <= 24 ? 1 : win <= 72 ? 3 : 6, nb = win / step, now = Date.now();
    const b = Array.from({ length: nb }, () => new Map<string, number>());
    for (const i of shown) { const k = Math.floor((now - Date.parse(i.published_at)) / (step * 3600_000)); const slot = b[nb - 1 - k]; if (slot) slot.set(i.source_type, (slot.get(i.source_type) ?? 0) + 1); }
    return { b, step };
  }, [shown, win]);
  const maxB = Math.max(1, ...buckets.b.map((m) => [...m.values()].reduce((a, c) => a + c, 0)));

  const projects = useMemo(() => {
    const m = new Map<string, number>(); for (const i of shown) for (const p of i.project_ids ?? []) m.set(p, (m.get(p) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [shown]);

  const s = site.data ?? {}, o = over.data?.stats ?? {}, cs = chain.data?.stats ?? {};
  const rounds: any[] = (chain.data?.rounds ?? []).slice(0, 24).reverse();
  const validators: any[] = chain.data?.validators ?? [];
  const latest = items[0]?.published_at ? Math.round((Date.now() - Date.parse(items[0].published_at)) / 60000) : null;
  const perHour = shown.length / win;

  // radial network: hub = Canton Signals, nodes = top hosts sized by volume
  const W = 640, H = 420, cx = W / 2, cy = H / 2;
  const maxH = Math.max(1, ...hosts.map(([, v]) => v.n));
  const nodes = hosts.map(([h, v], i) => {
    const ring = i < 8 ? 120 : 180, k = i < 8 ? i / 8 : (i - 8) / 16;
    const a = k * Math.PI * 2 + (i < 8 ? 0 : 0.2);
    return { h, v, x: cx + Math.cos(a) * ring * 1.35, y: cy + Math.sin(a) * ring * 0.85, r: 6 + (v.n / maxH) * 18 };
  });

  return <div className="seo-grid net">
    <section className="net-hero">
      <div><span className="net-live"><i /> Live network</span>
        <h2>{fmt(o.signals)} signals across {fmt(s.projects)} projects</h2>
        <p>The Canton Signals network ingests websites, news, GitHub and briefings around the clock. {latest != null ? `Last signal ${latest < 60 ? `${latest} min` : `${Math.round(latest / 60)} h`} ago` : "Loading latest signal"} · {perHour.toFixed(1)} signals/hour in the selected window.</p></div>
      <div className="net-win" role="group" aria-label="Time window">
        {([24, 72, 168] as const).map((w) => <button key={w} aria-pressed={win === w} onClick={() => setWin(w)}>{w === 168 ? "7d" : `${w}h`}</button>)}
      </div>
    </section>

    <div className="seo-grid g5">
      {[["Signals indexed", o.signals, "c1"], ["News stories", o.news, "c2"], ["Registry projects", s.projects, "c3"], ["Repositories tracked", s.repositories, "c4"], ["Developers", s.developers, "c5"]].map(([l, v, c]) =>
        <section key={l as string} className={`seo-card kpi net-kpi ${c}`}><div className="l">{l}</div><div className="v">{fmt(v)}</div></section>)}
    </div>

    <div className="seo-grid g2">
      <section className="seo-card">
        <h3>Signal network map<small>top sources · {shown.length} signals</small></h3>
        <svg viewBox={`0 0 ${W} ${H}`} className="net-map" role="img" aria-label="Source network map">
          {nodes.map((nd) => <line key={`l-${nd.h}`} x1={cx} y1={cy} x2={nd.x} y2={nd.y} className={`net-edge ${colorOf(nd.v.t)} ${hover && hover !== nd.h ? "dim" : ""}`} strokeWidth={1 + (nd.v.n / maxH) * 4} />)}
          {nodes.map((nd, i) => <circle key={`p-${nd.h}`} r="3" className={`net-pulse ${colorOf(nd.v.t)}`} style={{ offsetPath: `path("M${nd.x},${nd.y} L${cx},${cy}")`, animationDelay: `${(i % 8) * 0.35}s` }} />)}
          <circle cx={cx} cy={cy} r="34" className="net-hub" /><text x={cx} y={cy + 4} textAnchor="middle" className="net-hub-t">SIGNALS</text>
          {nodes.map((nd) => <g key={nd.h} onMouseEnter={() => setHover(nd.h)} onMouseLeave={() => setHover(null)} className={`net-node ${colorOf(nd.v.t)} ${hover && hover !== nd.h ? "dim" : ""}`}>
            <circle cx={nd.x} cy={nd.y} r={nd.r} /><title>{`${nd.h}: ${nd.v.n} signals (${typeName(nd.v.t)})`}</title>
            {(hover === nd.h || nd.r > 14) && <text x={nd.x} y={nd.y - nd.r - 5} textAnchor="middle">{nd.h.replace(/^www\./, "").slice(0, 22)} · {nd.v.n}</text>}
          </g>)}
        </svg>
      </section>
      <section className="seo-card">
        <h3>Source mix<small>click to toggle</small></h3>
        <div className="net-legend">
          {types.map(([t, c]) => <button key={t} className={`net-tog ${colorOf(t)}`} aria-pressed={!off.has(t)} onClick={() => setOff((p) => { const n = new Set(p); n.has(t) ? n.delete(t) : n.add(t); return n; })}>
            <i /> {typeName(t)} <b>{c}</b></button>)}
        </div>
        <div className="net-stack">{types.filter(([t]) => !off.has(t)).map(([t, c]) => <i key={t} className={colorOf(t)} style={{ flexGrow: c }} title={`${typeName(t)} ${c}`} />)}</div>
        <h3 style={{ marginTop: 18 }}>Signal velocity<small>per {buckets.step}h</small></h3>
        <div className="net-bars">{buckets.b.map((m, i) => <div key={i} className="net-col" title={`${[...m.values()].reduce((a, c) => a + c, 0)} signals`}>
          {[...m.entries()].map(([t, c]) => <i key={t} className={colorOf(t)} style={{ height: `${(c / maxB) * 100}%` }} />)}</div>)}</div>
        <h3 style={{ marginTop: 18 }}>Most-mentioned projects</h3>
        <div className="seo-list">{projects.length ? projects.map(([p, c]) => <a key={p} className="net-proj" href={`/registry/${p}`}><span>{p}</span><div className="bar"><i style={{ width: `${(c / (projects[0]?.[1] || 1)) * 100}%` }} /></div><b>{c}</b></a>) : <p className="seo-mut">No project-tagged signals in this window.</p>}</div>
      </section>
    </div>

    <div className="seo-grid g2">
      <section className="seo-card">
        <h3>Canton chain pulse<small>snapshot {chain.data?.capturedAt ? new Date(chain.data.capturedAt).toLocaleDateString("en-US") : "—"}</small></h3>
        <div className="seo-grid g3 net-chain">
          <div><span>Validators</span><b className="c3">{fmt(cs.total_validator)}</b></div>
          <div><span>Super validators</span><b className="c1">{fmt(cs.total_sv)}</b></div>
          <div><span>Transactions</span><b className="c2">{cs.total_transaction ? compact(cs.total_transaction) : "—"}</b></div>
          <div><span>Parties</span><b className="c4">{cs.total_parties ? compact(cs.total_parties) : "—"}</b></div>
          <div><span>CC supply</span><b className="c5">{cs.total_cc ? compact(Number(cs.total_cc)) : "—"}</b></div>
          <div><span>CC price</span><b className="c6">{cs.cc_price ? `$${cs.cc_price}` : "—"}</b></div>
        </div>
      </section>
      <section className="seo-card">
        <h3>Top validators by activity<small>{validators.length} listed</small></h3>
        <div className="seo-list">{[...validators].sort((a, b) => (b[3] ?? 0) - (a[3] ?? 0)).slice(0, 8).map((v, i, arr) =>
          <div key={v[0]} className="net-proj"><span>{v[1] || String(v[0]).split("::")[0]}</span><div className="bar"><i className={PAL[i % 6]} style={{ width: `${((v[3] ?? 0) / (arr[0]?.[3] || 1)) * 100}%` }} /></div><b>{fmt(v[3])}</b></div>)}</div>
        {rounds.length > 0 && <p className="seo-mut" style={{ marginTop: 10 }}>Latest mining round #{fmt(rounds[rounds.length - 1]?.round)}</p>}
      </section>
    </div>

    <section className="seo-card">
      <h3>Live signal stream<small>newest first</small></h3>
      <div className="net-stream">{shown.slice(0, 14).map((i) => <a key={i.id} href={i.url} target="_blank" rel="noreferrer" className={colorOf(i.source_type)}>
        <i /><span className="t">{i.title}</span><span className="m">{typeName(i.source_type)} · {(i.host || "").replace(/^www\./, "")} · {new Date(i.published_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} EST</span></a>)}</div>
    </section>
    {(feed.error || over.error) && <p className="seo-mut">Some live network data is unavailable right now; saved figures are shown.</p>}
  </div>;
}
