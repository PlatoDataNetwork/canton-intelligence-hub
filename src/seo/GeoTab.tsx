/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import "./geo-dashboard.css";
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
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const v = d.visibility ?? {};
  const scoreOf = (keys?: string[]) => {
    const rows = (v.engines ?? []).filter((e: any) => keys?.includes(e.engine));
    if (!rows.length) return null;
    return { score: Math.round(rows.reduce((a: number, e: any) => a + (e.geoScore ?? 0), 0) / rows.length), mentioned: rows.reduce((a: number, e: any) => a + (e.mentioned ?? 0), 0), total: rows.reduce((a: number, e: any) => a + (e.total ?? 0), 0) };
  };

  const nodes = engines.map((e) => ({ ...e, s: scoreOf(e.engine.botric) }));
  const rows = crawlers.filter((c) => (filter === "all" || c.purpose === filter) && (!pick || c.key === pick));
  const ai = d.aiTraffic?.totals ?? {};

  return <div className="seo-grid net geo geo-dashboard">
    <section className="geo-intro">
      <div><span className="geo-eyebrow">GENERATIVE ENGINE OPTIMIZATION</span>
        <h2>AI visibility & discovery</h2>
        <p>How AI engines reach, read and reference Canton Signals.</p></div>
      <div className="geo-run">
        <button type="button" className="page-pin-btn" disabled={live} onClick={() => qc.invalidateQueries({ queryKey: ["geo"] })}><RefreshCw size={14} className={live ? "animate-spin" : ""} />{live ? "Checking…" : "Run live check"}</button>
        {checkedAt > 0 && <small>Live files checked {new Date(checkedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</small>}
      </div>
    </section>

    <div className="geo-metrics" aria-label="GEO summary">
      {([
        ["Technical readiness", done.length ? `${ready}%` : "—", `${passed} of ${done.length} completed checks pass`, "Live site"],
        ["Crawler access", robots ? `${allowed}/${crawlers.length}` : "—", "AI and search crawlers allowed", "Live robots.txt"],
        ["Discoverable addresses", files.length ? fmt(urls) : "—", files.length ? `${files.length} sitemap files checked` : "Reading sitemap files", "Live sitemaps"],
        ["GEO score", fmt(v.geoScore), "Visibility, not technical readiness", "Saved Analytics run"],
      ] as const).map(([label, value, detail, source]) => <section className="geo-metric" key={label}><span>{label}</span><strong>{value}</strong><p>{detail}</p><small>{source}</small></section>)}
    </div>

    <section className="seo-card geo-engine-panel">
      <h3>AI engine reach<small>Live access · visibility from the saved Analytics run</small></h3>
      <p className="geo-caption">Select an engine to filter the crawler table. Access does not guarantee a mention or citation.</p>
      <div className="geo-engine-grid">{nodes.map((nd) => <button key={nd.engine.key} type="button" className="geo-engine-tile" aria-pressed={pick === nd.engine.key} aria-label={`Filter crawlers: ${nd.engine.name}`} onClick={() => setPick((p) => p === nd.engine.key ? null : nd.engine.key)}>
        <AiPlatformName engine={nd.engine.key} label={nd.engine.name} size={20} />
        <span className={`geo-access-status ${nd.status === "blocked" ? "no" : nd.status === "partial" ? "partial" : "open"}`}>{nd.status === "blocked" ? "Blocked" : nd.status === "partial" ? "Partly allowed" : "Allowed"}<small>{nd.crawlers.filter((c) => c.access !== "blocked").length}/{nd.crawlers.length} crawlers</small></span>
        <span className="geo-engine-score"><span>Visibility score</span><b>{nd.s?.score ?? "—"}</b></span>
        <small className="geo-engine-mentions">{nd.s ? `Named in ${nd.s.mentioned} of ${nd.s.total} answers` : "Not scored in the saved run"}</small>
      </button>)}</div>
      {!nodes.length && <p className="seo-mut">{robotsQ.isLoading ? "Reading crawler access…" : "robots.txt could not be read."}</p>}
    </section>

    <section className="seo-card geo-readiness-panel">
      <h3>Readiness checks<small>Live · {passed}/{done.length} completed checks pass</small></h3>
      <div className="geo-readiness-summary">
        <svg viewBox="0 0 120 120" className="geo-ring" role="img" aria-label={`Technical readiness ${ready}%`}>
          <circle cx="60" cy="60" r="50" className="t" />
          <circle cx="60" cy="60" r="50" className="f" strokeDasharray={`${(ready / 100) * 314.2} 314.2`} transform="rotate(-90 60 60)" />
          <text x="60" y="66" textAnchor="middle">{done.length ? `${ready}%` : "…"}</text>
        </svg>
        <div><b>Can engines read and understand the site?</b><p>These checks verify access, homepage structure and discovery files served now. They do not measure whether AI engines cite Canton Signals.</p></div>
      </div>
      <ul className="geo-checks">{checks.map((c) => <li key={c.label} className={c.pass == null ? "wait" : c.pass ? "ok" : "no"}><i aria-hidden="true" /><span>{c.label}<small>{c.detail}</small></span><span className="geo-check-verdict">{c.pass == null ? "Pending" : c.pass ? "Pass" : "Fail"}</span></li>)}</ul>
    </section>

    <section className="seo-card geo-crawler-panel">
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

    <div className="geo-bottom-grid">
    <section className="seo-card">
        <h3>What engines can discover<small>{files.length ? `${fmt(urls)} addresses` : mapQ.isLoading ? "counting…" : "unavailable"}</small></h3>
        <div className="net-stack geo-stack">{kinds.map((k, i) => <i key={k.k} className={PAL[(i + 2) % PAL.length]} style={{ flexGrow: Math.max(k.n, urls * 0.02) }} title={`${k.k}: ${fmt(k.n)}`} />)}</div>
        <div className="seo-list geo-kinds">{kinds.map((k, i) => <div key={k.k} className="net-proj"><span>{k.k}</span><div className="bar"><i className={PAL[(i + 2) % PAL.length]} style={{ width: `${(k.n / Math.max(1, ...kinds.map((x) => x.n))) * 100}%` }} /></div><b>{fmt(k.n)}</b></div>)}</div>
        {mapQ.error && <p className="seo-mut">The sitemap could not be read from this host right now.</p>}
        <h3 style={{ marginTop: 18 }}>AI-readable summary<small>llms.txt</small></h3>
        <p className="seo-mut">{llmsQ.isLoading ? "Checking…" : llmsOk ? <>Served as plain text with {llmsLinks} linked pages. <a href="/llms.txt" target="_blank" rel="noreferrer">Open llms.txt</a></> : "No plain-text llms.txt is served from this host."}</p>
    </section>
    <section className="seo-card">
        <h3>AI assistant traffic<small>Saved Analytics · 30 days</small></h3>
        <p className="geo-caption">Observed assistant sessions and sources naming Canton Signals. Separate from live crawler access.</p>
        <div className="seo-grid geo-three net-chain">
          <div><span>AI sessions</span><b className="c4">{fmt(ai.sessions)}</b></div>
          <div><span>All sessions</span><b className="c3">{fmt(ai.totalSessions)}</b></div>
          <div><span>Sources citing you</span><b className="c1">{fmt(v.citationsNamingYou)}<small> / {fmt(v.totalCitations)}</small></b></div>
        </div>
      </section>
    </div>
  </div>;
}
