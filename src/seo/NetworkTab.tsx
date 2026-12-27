/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  FRESHNESS_LABEL, WINDOWS, activityIsFlat, activityTiers, firstWindowWithData, freshnessOf,
  inWindow, newestAt, operators, topHosts, windowLabel,
  type FeedItem, type Validator, type WindowHours,
} from "./network-data";

// Network data story: Signal Feed flow, sources, ecosystem scale and Canton chain activity,
// read from the same public endpoints/snapshots the rest of the site uses.
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); };
const fmt = (v: any) => (typeof v === "number" && isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "—");
const compact = (v: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const TYPES: Record<string, string> = { muse: "Briefings", web: "Websites", github: "GitHub", rss: "News", intel: "Signals V2" };
const typeName = (t: string) => TYPES[t] ?? t;
const PAL = ["c1", "c2", "c3", "c4", "c5", "c6"];
const MAP_NODES = 12;

/** "3 h ago", "6 d ago" — the plain answer the old tab never gave when ingestion stopped. */
function ago(ms: number) {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}
const stamp = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " EST";

export function NetworkTab() {
  const site = useQuery({ queryKey: ["net-site"], queryFn: () => get("/canton/data/site-stats.json"), staleTime: 3600_000 });
  const over = useQuery({ queryKey: ["net-over"], queryFn: () => get("/api/public/overview-stats"), staleTime: 600_000 });
  const feed = useQuery({ queryKey: ["net-feed"], queryFn: () => get("/api/public/feed-items?all=1"), staleTime: 300_000 });
  const chain = useQuery({ queryKey: ["net-chain"], queryFn: () => get("/canton/data/validators-startup.json"), staleTime: 3600_000 });
  const [off, setOff] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [win, setWin] = useState<WindowHours>(72);

  const items: FeedItem[] = feed.data?.items ?? [];
  const types = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.source_type, (m.get(i.source_type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);
  const colorOf = (t: string) => PAL[Math.max(0, types.findIndex(([k]) => k === t)) % PAL.length];

  const shown = useMemo(() => inWindow(items, win, off), [items, off, win]);
  const newest = useMemo(() => newestAt(items), [items]);
  const fresh = freshnessOf(newest);
  // When the chosen window is empty but the feed is not, offer the narrowest window that has data
  // instead of leaving three sections blank with no explanation.
  const rescue = useMemo(() => (shown.length || !items.length ? null : firstWindowWithData(items, off)), [shown.length, items, off]);

  const hosts = useMemo(() => topHosts(shown, 24), [shown]);
  const mapHosts = hosts.slice(0, MAP_NODES);

  const buckets = useMemo(() => {
    const span = win === 0 ? Math.max(24, newest && items.length ? (Date.now() - Math.min(...items.map((i) => Date.parse(i.published_at!)).filter(Number.isFinite))) / 3600_000 : 168) : win;
    const step = span <= 24 ? 1 : span <= 72 ? 3 : span <= 168 ? 6 : 24;
    const nb = Math.max(1, Math.round(span / step)), now = Date.now();
    const b = Array.from({ length: nb }, () => new Map<string, number>());
    for (const i of shown) {
      const k = Math.floor((now - Date.parse(i.published_at!)) / (step * 3600_000));
      const slot = b[nb - 1 - k];
      if (slot) slot.set(i.source_type, (slot.get(i.source_type) ?? 0) + 1);
    }
    return { b, step };
  }, [shown, win, items, newest]);
  const maxB = Math.max(1, ...buckets.b.map((m) => [...m.values()].reduce((a, c) => a + c, 0)));

  const projects = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of shown) for (const p of i.project_ids ?? []) m.set(p, (m.get(p) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [shown]);

  const s = site.data ?? {}, o = over.data?.stats ?? {}, cs = chain.data?.stats ?? {};
  const rounds: any[] = (chain.data?.rounds ?? []).slice(0, 24).reverse();
  const validators: Validator[] = chain.data?.validators ?? [];
  const ops = useMemo(() => operators(validators, 8), [validators]);
  const flat = activityIsFlat(ops);
  const tiers = useMemo(() => activityTiers(validators, 4), [validators]);
  const hours = win === 0 ? (newest && items.length ? Math.max(1, (Date.now() - Math.min(...items.map((i) => Date.parse(i.published_at!)).filter(Number.isFinite))) / 3600_000) : 1) : win;
  const perHour = shown.length / hours;

  // Radial map: one evenly-spaced spoke per top source, so labels never collide.
  const W = 640, H = 420, cx = W / 2, cy = H / 2;
  const maxH = Math.max(1, ...mapHosts.map((h) => h.n));
  const nodes = mapHosts.map((h, i) => {
    const a = (i / Math.max(1, mapHosts.length)) * Math.PI * 2 - Math.PI / 2;
    const ring = 150;
    return { ...h, x: cx + Math.cos(a) * ring * 1.3, y: cy + Math.sin(a) * ring * 0.82, r: 6 + (h.n / maxH) * 18 };
  });

  const Empty = ({ children }: { children: React.ReactNode }) => <p className="seo-mut net-empty">{children}</p>;
  const feedState = feed.isPending ? "loading" : feed.error ? "error" : items.length ? "ready" : "empty";

  return <div className="seo-grid net">
    <section className="net-hero">
      <div>
        <span className={`net-live net-state-${fresh}`}><i /> {FRESHNESS_LABEL[fresh]}</span>
        <h2>{fmt(o.signals)} signals across {fmt(s.projects)} projects</h2>
        <p>
          The Canton Signals network ingests websites, news, GitHub and briefings around the clock.{" "}
          {feedState === "loading" ? "Loading the signal feed…"
            : feedState === "error" ? "The live feed is unreachable right now, so the figures below are the saved ones."
            : newest === null ? "No signal in the feed carries a date."
            : <>Newest signal {ago(Date.now() - newest)} ({stamp(newest)}).</>}
          {feedState === "ready" && <> {fmt(shown.length)} signals in the {windowLabel(win)} window · {perHour.toFixed(1)}/hour.</>}
        </p>
      </div>
      <div className="net-win" role="group" aria-label="Time window">
        {WINDOWS.map(([w, label]) => <button key={w} aria-pressed={win === w} onClick={() => setWin(w)}>{label}</button>)}
      </div>
    </section>

    {rescue !== null && rescue !== undefined && (
      <div className="net-rescue">
        <span>No signals in the {windowLabel(win)} window{newest ? `, because the newest is ${ago(Date.now() - newest)}` : ""}. The sections below are empty for that reason, not because of an error.</span>
        <button type="button" onClick={() => setWin(rescue)}>Show the {windowLabel(rescue)} window</button>
      </div>
    )}

    <div className="seo-grid g5">
      {[["Signals indexed", o.signals, "c1"], ["News stories", o.news, "c2"], ["Registry projects", s.projects, "c3"], ["Repositories tracked", s.repositories, "c4"], ["Developers", s.developers, "c5"]].map(([l, v, c]) =>
        <section key={l as string} className={`seo-card kpi net-kpi ${c}`}><div className="l">{l as string}</div><div className="v">{fmt(v)}</div></section>)}
    </div>

    <div className="seo-grid g2">
      <section className="seo-card">
        <h3>Signal network map<small>{nodes.length ? `top ${nodes.length} of ${hosts.length} sources · ${fmt(shown.length)} signals` : "no sources in this window"}</small></h3>
        {nodes.length ? (
          <svg viewBox={`0 0 ${W} ${H}`} className="net-map" role="img" aria-label="Source network map">
            {nodes.map((nd) => <line key={`l-${nd.host}`} x1={cx} y1={cy} x2={nd.x} y2={nd.y} className={`net-edge ${colorOf(nd.type)} ${hover && hover !== nd.host ? "dim" : ""}`} strokeWidth={1 + (nd.n / maxH) * 4} />)}
            {nodes.map((nd, i) => <circle key={`p-${nd.host}`} r="3" className={`net-pulse ${colorOf(nd.type)}`} style={{ offsetPath: `path("M${nd.x},${nd.y} L${cx},${cy}")`, animationDelay: `${(i % 6) * 0.4}s` }} />)}
            <circle cx={cx} cy={cy} r="38" className="net-hub" />
            <text x={cx} y={cy + 4} textAnchor="middle" className="net-hub-t">CANTON</text>
            {nodes.map((nd) => <g key={nd.host} onMouseEnter={() => setHover(nd.host)} onMouseLeave={() => setHover(null)} className={`net-node ${colorOf(nd.type)} ${hover && hover !== nd.host ? "dim" : ""}`}>
              <circle cx={nd.x} cy={nd.y} r={nd.r} />
              <title>{`${nd.host}: ${nd.n} signals (${typeName(nd.type)})`}</title>
              <text x={nd.x} y={nd.y - nd.r - 6} textAnchor="middle">{nd.host.slice(0, 20)}</text>
              <text x={nd.x} y={nd.y + nd.r + 13} textAnchor="middle" className="net-node-n">{nd.n}</text>
            </g>)}
          </svg>
        ) : <Empty>{feedState === "loading" ? "Loading sources…" : "No source published a signal inside this window. Widen it above."}</Empty>}
      </section>

      <section className="seo-card">
        <h3>Where signals come from<small>{hosts.length ? `${hosts.length} sources in this window` : "nothing in this window"}</small></h3>
        {hosts.length ? <div className="seo-list net-ranked">{hosts.slice(0, 10).map((h) => (
          <div key={h.host} className={`net-proj ${colorOf(h.type)}`}>
            <span title={h.host}>{h.host}</span>
            <div className="bar"><i style={{ width: `${(h.n / (hosts[0]?.n || 1)) * 100}%` }} /></div>
            <b>{fmt(h.n)}</b>
          </div>
        ))}</div> : <Empty>Widen the window to see which hosts feed the network.</Empty>}

        <h3 style={{ marginTop: 18 }}>Source mix<small>click to mute a source</small></h3>
        <div className="net-legend">
          {types.map(([t, c]) => <button key={t} className={`net-tog ${colorOf(t)}`} aria-pressed={!off.has(t)} onClick={() => setOff((p) => { const n = new Set(p); if (n.has(t)) n.delete(t); else n.add(t); return n; })}>
            <i /> {typeName(t)} <b>{fmt(c)}</b></button>)}
        </div>
        <div className="net-stack">{types.filter(([t]) => !off.has(t)).map(([t, c]) => <i key={t} className={colorOf(t)} style={{ flexGrow: c }} title={`${typeName(t)} ${c}`} />)}</div>

        <h3 style={{ marginTop: 18 }}>Signal velocity<small>per {buckets.step}h · peak {fmt(maxB)}</small></h3>
        <div className="net-bars">{buckets.b.map((m, i) => <div key={i} className="net-col" title={`${[...m.values()].reduce((a, c) => a + c, 0)} signals`}>
          {[...m.entries()].map(([t, c]) => <i key={t} className={colorOf(t)} style={{ height: `${(c / maxB) * 100}%` }} />)}</div>)}</div>
        <div className="net-axis"><span>{windowLabel(win) === "All" ? "oldest" : `${windowLabel(win)} ago`}</span><span>now</span></div>

        <h3 style={{ marginTop: 18 }}>Most-mentioned projects</h3>
        <div className="seo-list">{projects.length
          ? projects.map(([p, c]) => <a key={p} className="net-proj" href={`/registry/${p}`}><span>{p}</span><div className="bar"><i style={{ width: `${(c / (projects[0]?.[1] || 1)) * 100}%` }} /></div><b>{fmt(c)}</b></a>)
          : <Empty>No signal in this window is tagged to a registry project.</Empty>}</div>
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
        {tiers.length > 0 && <>
          <h3 style={{ marginTop: 18 }}>How activity is distributed<small>{fmt(validators.length)} validators</small></h3>
          <div className="seo-list">{tiers.map((t) => (
            <div key={t.activity} className="net-proj c3">
              <span>{fmt(t.activity)} activity</span>
              <div className="bar"><i style={{ width: `${t.share * 100}%` }} /></div>
              <b>{fmt(t.validators)}</b>
            </div>
          ))}</div>
          <p className="seo-mut" style={{ marginTop: 8 }}>Most validators report an identical activity figure, so the number separates operators far less than its spread suggests.</p>
        </>}
      </section>

      <section className="seo-card">
        <h3>Validator operators<small>{fmt(validators.length)} validators{ops.length ? ` · largest ${ops.length} fleets` : ""}</small></h3>
        {ops.length ? <>
          <div className="seo-list">{ops.map((op, i) => (
            <div key={op.name} className="net-proj" title={`${op.name}: ${fmt(op.nodes)} validator${op.nodes === 1 ? "" : "s"}, activity ${fmt(op.activity)}`}>
              <span>{op.name}</span>
              <div className="bar"><i className={PAL[i % 6]} style={{ width: `${(op.nodes / (ops[0]?.nodes || 1)) * 100}%` }} /></div>
              <b>{fmt(op.nodes)}</b>
            </div>
          ))}</div>
          <p className="seo-mut" style={{ marginTop: 8 }}>
            Ranked by validators run, not by the activity figure{flat ? ", which is identical across every operator here" : ""}. An operator running several validators is listed once.
          </p>
        </> : <Empty>The validator snapshot is unavailable.</Empty>}
        {rounds.length > 0 && <p className="seo-mut" style={{ marginTop: 10 }}>Latest mining round #{fmt(rounds[rounds.length - 1]?.round)}</p>}
      </section>
    </div>

    <section className="seo-card">
      <h3>Live signal stream<small>{shown.length ? `newest first · ${fmt(shown.length)} in window` : "nothing in this window"}</small></h3>
      {shown.length ? <div className="net-stream">{[...shown]
        .sort((a, b) => Date.parse(b.published_at!) - Date.parse(a.published_at!))
        .slice(0, 14)
        .map((i) => <a key={i.id ?? i.url} href={i.url} target="_blank" rel="noreferrer" className={colorOf(i.source_type)}>
          <i /><span className="t">{i.title}</span>
          <span className="m">{typeName(i.source_type)} · {(i.host || "").replace(/^www\./, "")} · {stamp(Date.parse(i.published_at!))}</span>
        </a>)}</div>
        : <Empty>{feedState === "loading" ? "Loading the stream…" : feedState === "error" ? "The feed is unreachable right now." : "No signal was published inside this window."}</Empty>}
    </section>
    {(feed.error || over.error) && <p className="seo-mut">Some live network data is unavailable right now; saved figures are shown.</p>}
  </div>;
}
