/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CrawlerVisits } from "./CrawlerVisits";
import type { BotricBundle } from "./botric.functions";
import { PURPOSE_LABEL, type Access, type Purpose } from "./geo-crawlers";
import { AiPlatformName } from "./AiPlatformIcon";
import { fmt, PAL, useGeoLive } from "./geo-live";

const ACCESS: Record<Access, { label: string; cls: string }> = {
  explicit: { label: "Allowed by name", cls: "ok" },
  default: { label: "Allowed by default", cls: "soft" },
  blocked: { label: "Blocked", cls: "no" },
};
const FILTERS: ("all" | Purpose)[] = ["all", "search", "user", "training"];

export function GeoTab({ d }: { d: BotricBundle }) {
  const qc = useQueryClient();
  const { robotsQ, llmsQ, mapQ, robots, engines, crawlers, allowed, files, kinds, urls, llmsOk, llmsLinks, checks, done, passed, ready, live, checkedAt } = useGeoLive();
  const [pick, setPick] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const v = d.visibility ?? {};
  const scoreOf = (keys?: string[]) => {
    const rows = (v.engines ?? []).filter((e: any) => keys?.includes(e.engine));
    if (!rows.length) return null;
    return { score: Math.round(rows.reduce((a: number, e: any) => a + (e.geoScore ?? 0), 0) / rows.length), mentioned: rows.reduce((a: number, e: any) => a + (e.mentioned ?? 0), 0), total: rows.reduce((a: number, e: any) => a + (e.total ?? 0), 0) };
  };

  const W = 640, H = 420, cx = W / 2, cy = H / 2;
  const nodes = engines.map((e, i) => {
    const a = (i / Math.max(1, engines.length)) * Math.PI * 2 - Math.PI / 2;
    const s = scoreOf(e.engine.botric);
    return { ...e, s, c: PAL[i % PAL.length]!, x: cx + Math.cos(a) * 235, y: cy + Math.sin(a) * 150, r: 15 + ((s?.score ?? 0) / 100) * 15 };
  });
  const active = nodes.find((n) => n.engine.key === (hover ?? pick)) ?? null;
  const rows = crawlers.filter((c) => (filter === "all" || c.purpose === filter) && (!pick || c.key === pick));
  const ai = d.aiTraffic?.totals ?? {};

  return <div className="seo-grid net geo">
    <section className="net-hero geo-hero">
      <div><span className="net-live"><i /> Live GEO check</span>
        <h2>{robots ? `${allowed} of ${crawlers.length} AI and search crawlers can read this site` : "Checking crawler access…"}</h2>
        <p>Generative Engine Optimization: whether AI assistants can reach Canton Signals, what they can find, and whether they name it. Access, homepage structure and discovery files are checked live; visibility scores come from the latest saved Analytics run.</p></div>
      <div className="geo-run">
        <button type="button" className="geo-btn" disabled={live} onClick={() => qc.invalidateQueries({ queryKey: ["geo"] })}>{live ? "Checking…" : "Run live check"}</button>
        {checkedAt > 0 && <small>Checked {new Date(checkedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</small>}
      </div>
    </section>

    <div className="seo-grid g2">
      <section className="seo-card">
        <h3>AI engine reach<small>click an engine to filter · size = visibility score</small></h3>
        <svg viewBox={`0 0 ${W} ${H}`} className="net-map" role="img" aria-label="AI engines and their access to this site">
          {nodes.map((nd) => <line key={`l-${nd.engine.key}`} x1={cx} y1={cy} x2={nd.x} y2={nd.y} className={`net-edge ${nd.c} geo-${nd.status} ${active && active !== nd ? "dim" : ""}`} strokeWidth={nd.status === "blocked" ? 1 : 2.5} />)}
          {nodes.filter((nd) => nd.status !== "blocked").map((nd, i) => <circle key={`p-${nd.engine.key}`} r="3.5" className={`net-pulse ${nd.c}`} style={{ offsetPath: `path("M${cx},${cy} L${nd.x},${nd.y}")`, animationDelay: `${i * 0.28}s` }} />)}
          <circle cx={cx} cy={cy} r="38" className="net-hub" /><text x={cx} y={cy - 2} textAnchor="middle" className="net-hub-t">CANTON</text><text x={cx} y={cy + 11} textAnchor="middle" className="net-hub-t">SIGNALS</text>
          {nodes.map((nd) => <g key={nd.engine.key} tabIndex={0} role="button" aria-pressed={pick === nd.engine.key} aria-label={`${nd.engine.name}: ${nd.status}`}
            onMouseEnter={() => setHover(nd.engine.key)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(nd.engine.key)} onBlur={() => setHover(null)}
            onClick={() => setPick((p) => (p === nd.engine.key ? null : nd.engine.key))} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick((p) => (p === nd.engine.key ? null : nd.engine.key)); } }}
            className={`net-node geo-node ${nd.c} geo-${nd.status} ${pick === nd.engine.key ? "on" : ""} ${active && active !== nd ? "dim" : ""}`}>
            <circle cx={nd.x} cy={nd.y} r={nd.r} />
            {nd.s && <text x={nd.x} y={nd.y + 4} textAnchor="middle" className="geo-score">{nd.s.score}</text>}
            <text x={nd.x} y={nd.y + (nd.y < cy ? -nd.r - 7 : nd.r + 15)} textAnchor="middle">{nd.engine.name}</text>
          </g>)}
        </svg>
        <div className="geo-detail" aria-live="polite">{active
          ? <><AiPlatformName engine={active.engine.key} label={active.engine.name} /><span>{active.crawlers.filter((c) => c.access !== "blocked").length}/{active.crawlers.length} crawlers allowed</span><span>{active.s ? `Visibility score ${active.s.score} · named in ${active.s.mentioned} of ${active.s.total} answers` : "No visibility score in the Analytics run"}</span></>
          : <span className="seo-mut">Hover or select an engine. A bright ring means every crawler is allowed; amber means some are blocked; red means all are.</span>}</div>
      </section>

      <section className="seo-card">
        <h3>Readiness checks<small>live · {passed}/{done.length} pass</small></h3>
        <div className="geo-ring-row">
          <svg viewBox="0 0 120 120" className="geo-ring" aria-label={`Technical readiness ${ready}%`}>
            <circle cx="60" cy="60" r="50" className="t" />
            <circle cx="60" cy="60" r="50" className="f" strokeDasharray={`${(ready / 100) * 314.2} 314.2`} transform="rotate(-90 60 60)" />
            <text x="60" y="66" textAnchor="middle">{done.length ? `${ready}%` : "…"}</text>
          </svg>
          <p className="seo-mut">Share of the checks below that pass against the files this site is serving now. It measures reachability and machine-readable structure, not whether engines cite the site.</p>
        </div>
        <ul className="geo-checks">{checks.map((c) => <li key={c.label} className={c.pass == null ? "wait" : c.pass ? "ok" : "no"}><i />{c.label}<small>{c.detail}</small></li>)}</ul>
      </section>
    </div>

    <div className="seo-grid g2">
      <section className="seo-card">
        <h3>Crawler access{pick ? ` · ${nodes.find((n) => n.engine.key === pick)?.engine.name}` : ""}<small>{rows.length} crawlers{pick && <> · <button type="button" className="chip" onClick={() => setPick(null)}>Show all</button></>}</small></h3>
        <div className="net-win geo-filter" role="group" aria-label="Crawler purpose">
          {FILTERS.map((f) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All" : PURPOSE_LABEL[f]}</button>)}
        </div>
        <div className="seo-scroll"><table className="seo-t geo-t"><thead><tr><th>Crawler</th><th>Engine</th><th>Purpose</th><th>Access</th></tr></thead><tbody>
          {rows.map((c) => <tr key={c.ua}><td><code>{c.ua}</code></td><td><AiPlatformName engine={c.key} label={c.engine} /></td><td>{PURPOSE_LABEL[c.purpose]}</td><td><span className={`geo-pill ${ACCESS[c.access].cls}`}>{ACCESS[c.access].label}</span></td></tr>)}
          {!rows.length && <tr><td colSpan={4} className="seo-mut">{robotsQ.isLoading ? "Reading robots.txt…" : robots ? "No crawlers match this filter." : "robots.txt could not be read."}</td></tr>}
        </tbody></table></div>
      </section>

      <CrawlerVisits />

    <section className="seo-card">
        <h3>What engines can discover<small>{files.length ? `${fmt(urls)} addresses` : mapQ.isLoading ? "counting…" : "unavailable"}</small></h3>
        <div className="net-stack geo-stack">{kinds.map((k, i) => <i key={k.k} className={PAL[(i + 2) % PAL.length]} style={{ flexGrow: Math.max(k.n, urls * 0.02) }} title={`${k.k}: ${fmt(k.n)}`} />)}</div>
        <div className="seo-list geo-kinds">{kinds.map((k, i) => <div key={k.k} className="net-proj"><span>{k.k}</span><div className="bar"><i className={PAL[(i + 2) % PAL.length]} style={{ width: `${(k.n / Math.max(1, ...kinds.map((x) => x.n))) * 100}%` }} /></div><b>{fmt(k.n)}</b></div>)}</div>
        {mapQ.error && <p className="seo-mut">The sitemap could not be read from this host right now.</p>}
        <h3 style={{ marginTop: 18 }}>AI-readable summary<small>llms.txt</small></h3>
        <p className="seo-mut">{llmsQ.isLoading ? "Checking…" : llmsOk ? <>Served as plain text with {llmsLinks} linked pages. <a href="/llms.txt" target="_blank" rel="noreferrer">Open llms.txt</a></> : "No plain-text llms.txt is served from this host."}</p>
        <h3 style={{ marginTop: 18 }}>AI assistant traffic<small>Analytics · 30 days</small></h3>
        <div className="seo-grid geo-three net-chain">
          <div><span>AI sessions</span><b className="c4">{fmt(ai.sessions)}</b></div>
          <div><span>All sessions</span><b className="c3">{fmt(ai.totalSessions)}</b></div>
          <div><span>Sources citing you</span><b className="c1">{fmt(v.citationsNamingYou)}<small> / {fmt(v.totalCitations)}</small></b></div>
        </div>
      </section>
    </div>
  </div>;
}
