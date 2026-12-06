/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CrawlerVisits } from "./CrawlerVisits";
import type { BotricBundle } from "./botric.functions";
import { PURPOSE_LABEL, countLocs, engineAccess, parseRobots, sitemapChildren, sitemapKind, type Access, type Purpose } from "./geo-crawlers";
import { AiPlatformName } from "./AiPlatformIcon";
import { inspectHomepage, type HomeGeoSignals } from "./home-geo-audit";

// Access and discovery are read live from this host's own files; visibility scores come from saved Analytics.
const text = async (u: string) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error(`${u} ${r.status}`); return { body: await r.text(), type: r.headers.get("content-type") ?? "" }; };
const jsonFile = async (path: string) => { const r = await fetch(path, { cache: "no-store" }); if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) return false; try { const value = await r.json(); return !!value && typeof value === "object"; } catch { return false; } };
const readAiFiles = async () => {
  const paths = { summary: "/ai/summary.json", faq: "/ai/faq.json", service: "/ai/service.json", agent: "/.well-known/webmcp.json" } as const;
  const entries = await Promise.all(Object.entries(paths).map(async ([key, path]) => [key, await jsonFile(path)] as const));
  return Object.fromEntries(entries) as Record<keyof typeof paths, boolean>;
};
const fmt = (v: any) => (typeof v === "number" && isFinite(v) ? v.toLocaleString("en-US") : "—");
const PAL = ["c1", "c2", "c3", "c4", "c5", "c6"];
const ACCESS: Record<Access, { label: string; cls: string }> = {
  explicit: { label: "Allowed by name", cls: "ok" },
  default: { label: "Allowed by default", cls: "soft" },
  blocked: { label: "Blocked", cls: "no" },
};
const FILTERS: ("all" | Purpose)[] = ["all", "search", "user", "training"];

async function readSitemaps() {
  const index = await text("/sitemap.xml");
  const children = sitemapChildren(index.body);
  if (!children.length) return { files: [{ path: "/sitemap.xml", kind: "Pages" as const, count: countLocs(index.body), ok: true }] };
  const files: { path: string; kind: ReturnType<typeof sitemapKind>; count: number; ok: boolean }[] = new Array(children.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < children.length; i = next++) {
      const path = children[i]!;
      let count = 0, ok = false;
      for (let attempt = 0; attempt < 2 && !ok; attempt++) {
        try { count = countLocs((await text(path)).body); ok = true; }
        catch { await new Promise((r) => setTimeout(r, 600)); }
      }
      files[i] = { path, kind: sitemapKind(path), count, ok };
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, children.length) }, worker));
  return { files };
}

export function GeoTab({ d }: { d: BotricBundle }) {
  const qc = useQueryClient();
  const robotsQ = useQuery({ queryKey: ["geo", "robots"], queryFn: () => text("/robots.txt"), staleTime: 300_000 });
  const llmsQ = useQuery({ queryKey: ["geo", "llms"], queryFn: () => text("/llms.txt"), staleTime: 300_000, retry: false });
  const mapQ = useQuery({ queryKey: ["geo", "sitemaps"], queryFn: readSitemaps, staleTime: 3600_000 });
  const homeQ = useQuery({ queryKey: ["geo", "homepage"], queryFn: () => text("/"), staleTime: 300_000 });
  const aiQ = useQuery({ queryKey: ["geo", "ai-files"], queryFn: readAiFiles, staleTime: 300_000 });
  const [pick, setPick] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");

  const robots = useMemo(() => (robotsQ.data ? parseRobots(robotsQ.data.body) : null), [robotsQ.data]);
  const home = useMemo(() => homeQ.data && typeof DOMParser !== "undefined" ? inspectHomepage(new DOMParser().parseFromString(homeQ.data.body, "text/html")) : null, [homeQ.data]);
  const engines = useMemo(() => (robots ? engineAccess(robots) : []), [robots]);
  const crawlers = engines.flatMap((e) => e.crawlers.map((c) => ({ ...c, engine: e.engine.name, key: e.engine.key })));
  const allowed = crawlers.filter((c) => c.access !== "blocked").length;
  const named = crawlers.filter((c) => c.access === "explicit").length;

  const v = d.visibility ?? {};
  const scoreOf = (keys?: string[]) => {
    const rows = (v.engines ?? []).filter((e: any) => keys?.includes(e.engine));
    if (!rows.length) return null;
    return { score: Math.round(rows.reduce((a: number, e: any) => a + (e.geoScore ?? 0), 0) / rows.length), mentioned: rows.reduce((a: number, e: any) => a + (e.mentioned ?? 0), 0), total: rows.reduce((a: number, e: any) => a + (e.total ?? 0), 0) };
  };

  const files = mapQ.data?.files ?? [];
  const kinds = (["Pages", "Registry", "Stories", "Other"] as const).map((k) => ({ k, n: files.filter((f) => f.kind === k).reduce((a, f) => a + f.count, 0), files: files.filter((f) => f.kind === k).length })).filter((x) => x.files > 0);
  const urls = files.reduce((a, f) => a + f.count, 0);

  const llmsOk = !!llmsQ.data && llmsQ.data.type.includes("text/plain") && llmsQ.data.body.trimStart().startsWith("#");
  const llmsLinks = llmsOk ? (llmsQ.data!.body.match(/\]\(https?:\/\//g) ?? []).length : 0;
  const access = (ua: string) => crawlers.find((c) => c.ua === ua)?.access;
  const homeCheck = (fn: (h: HomeGeoSignals) => boolean) => homeQ.isLoading ? null : home ? fn(home) : false;
  const homeDetail = (fn: (h: HomeGeoSignals) => string, fallback: string) => home ? fn(home) : fallback;

  // Every line checks a live response. None of these values estimates future citations or ranking.
  const checks: { label: string; pass: boolean | null; detail: string }[] = [
    { label: "robots.txt is reachable", pass: robotsQ.isLoading ? null : !!robots, detail: robots ? `${robots.groups.length} crawler groups` : "Could not be read" },
    { label: "ChatGPT search crawler allowed", pass: robots ? access("OAI-SearchBot") !== "blocked" : null, detail: "OAI-SearchBot" },
    { label: "Perplexity crawler allowed", pass: robots ? access("PerplexityBot") !== "blocked" : null, detail: "PerplexityBot" },
    { label: "Claude search crawler allowed", pass: robots ? access("Claude-SearchBot") !== "blocked" : null, detail: "Claude-SearchBot" },
    { label: "Google and Bing crawlers allowed", pass: robots ? access("Googlebot") !== "blocked" && access("Bingbot") !== "blocked" : null, detail: "Googlebot · Bingbot" },
    { label: "Sitemap declared in robots.txt", pass: robots ? robots.sitemaps.length > 0 : null, detail: robots?.sitemaps[0] ?? "No Sitemap line" },
    { label: "Sitemap files load", pass: mapQ.isLoading ? null : files.length > 0 && files.every((f) => f.ok), detail: files.length ? (files.every((f) => f.ok) ? `${files.length} files · ${fmt(urls)} addresses` : `${files.filter((f) => !f.ok).length} of ${files.length} files failed to load`) : "Could not be read" },
    { label: "llms.txt served as plain text", pass: llmsQ.isLoading ? null : llmsOk, detail: llmsOk ? `${llmsLinks} linked pages` : "Missing or not plain text" },
    { label: "Homepage H1 matches the brand", pass: homeCheck((h) => h.h1 === "Canton Signals"), detail: homeDetail((h) => h.h1 || "Missing H1", "Homepage unavailable") },
    { label: "Canonical homepage address", pass: homeCheck((h) => h.canonical === "https://canton.w3ai.io/"), detail: homeDetail((h) => h.canonical || "Missing canonical", "Homepage unavailable") },
    { label: "WebSite and Organization schema", pass: homeCheck((h) => ["WebSite", "Organization"].every((t) => h.schemaTypes.includes(t))), detail: homeDetail((h) => h.schemaTypes.join(" · ") || "No schema found", "Homepage unavailable") },
    { label: "FAQPage and WebApplication schema", pass: homeCheck((h) => ["FAQPage", "WebApplication"].every((t) => h.schemaTypes.includes(t))), detail: "Matches visible FAQs and the free Terminal" },
    { label: "Schema description matches metadata", pass: homeCheck((h) => !!h.metaDescription && h.schemaDescriptions.includes(h.metaDescription)), detail: "Consistent entity description" },
    { label: "Homepage has a modification date", pass: homeCheck((h) => h.hasDateModified), detail: "dateModified in JSON-LD" },
    { label: "Publisher contact and social identity", pass: homeCheck((h) => h.hasContactPoint && h.sameAsCount > 0), detail: homeDetail((h) => `${h.sameAsCount} sameAs profiles`, "Homepage unavailable") },
    { label: "Every homepage image has alt text", pass: homeCheck((h) => h.imagesWithoutAlt === 0), detail: homeDetail((h) => `${h.imagesWithoutAlt} missing`, "Homepage unavailable") },
    { label: "Lists, comparison table and attributed quote", pass: homeCheck((h) => h.hasListsAndTables && h.hasAttributedQuote), detail: "Machine-readable content formats" },
    { label: "Skip link and voice summary", pass: homeCheck((h) => h.hasSkipLink && h.hasSpeakable), detail: "Accessibility and Speakable schema" },
    { label: "Authoritative external sources linked", pass: homeCheck((h) => h.externalSourceCount >= 3), detail: homeDetail((h) => `${h.externalSourceCount} official documentation/source links`, "Homepage unavailable") },
    { label: "RSS feed linked in the page head", pass: homeCheck((h) => h.hasRss), detail: "/rss.xml" },
    { label: "AI summary, FAQ and service JSON", pass: aiQ.isLoading ? null : !!aiQ.data && aiQ.data.summary && aiQ.data.faq && aiQ.data.service, detail: aiQ.data ? `${[aiQ.data.summary, aiQ.data.faq, aiQ.data.service].filter(Boolean).length}/3 readable JSON files` : "Files unavailable" },
    { label: "AI agent tool manifest", pass: aiQ.isLoading ? null : !!aiQ.data?.agent, detail: "/.well-known/webmcp.json" },
  ];
  const done = checks.filter((c) => c.pass != null);
  const passed = done.filter((c) => c.pass).length;
  const ready = done.length ? Math.round((passed / done.length) * 100) : 0;

  const W = 640, H = 420, cx = W / 2, cy = H / 2;
  const nodes = engines.map((e, i) => {
    const a = (i / Math.max(1, engines.length)) * Math.PI * 2 - Math.PI / 2;
    const s = scoreOf(e.engine.botric);
    return { ...e, s, c: PAL[i % PAL.length]!, x: cx + Math.cos(a) * 235, y: cy + Math.sin(a) * 150, r: 15 + ((s?.score ?? 0) / 100) * 15 };
  });
  const active = nodes.find((n) => n.engine.key === (hover ?? pick)) ?? null;
  const rows = crawlers.filter((c) => (filter === "all" || c.purpose === filter) && (!pick || c.key === pick));
  const live = robotsQ.isFetching || mapQ.isFetching || llmsQ.isFetching || homeQ.isFetching || aiQ.isFetching;
  const checkedAt = Math.max(robotsQ.dataUpdatedAt, mapQ.dataUpdatedAt, llmsQ.dataUpdatedAt, homeQ.dataUpdatedAt, aiQ.dataUpdatedAt);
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

    <div className="seo-grid g5">
      {([
        ["Technical readiness", done.length ? `${ready}%` : "—", `${passed} of ${done.length} live checks pass`, "c1"],
        ["GEO score", v.geoScore ?? "—", "Saved Botric run · rescan after deployment", "c4"],
        ["AI mention rate", v.mentionRate != null ? `${v.mentionRate}%` : "—", `${v.promptsTested ?? 0} prompts tested`, "c3"],
        ["Crawlers allowed", robots ? `${allowed}/${crawlers.length}` : "—", `${named} named in robots.txt`, "c6"],
        ["Addresses in sitemaps", files.length ? fmt(urls) : "—", files.every((f) => f.ok) ? `${files.length} sitemap files` : `partial: ${files.filter((f) => !f.ok).length} files failed`, "c5"],
      ] as const).map(([l, val, s, c]) => <section key={l} className={`seo-card kpi net-kpi ${c}`}><div className="l">{l}</div><div className="v">{val}</div><div className="s">{s}</div></section>)}
    </div>

    <section className="seo-card">
      <h3>Visibility by AI engine<small>latest Analytics run · share of tested answers that name Canton Signals</small></h3>
      <div className="geo-engines">{(v.engines ?? []).length ? (v.engines as any[]).map((e, i) => {
        const rate = e.total ? (e.mentioned / e.total) * 100 : 0;
        return <div key={e.engine} className={`geo-eng ${PAL[i % PAL.length]}`}>
          <div className="h"><AiPlatformName engine={e.engine} /><span>{e.mentioned}/{e.total} answers</span></div>
          <div className="geo-meter"><i style={{ width: `${rate}%` }} /></div>
          <div className="f">
            <div><span>Mention rate</span><b>{rate.toFixed(0)}%</b></div>
            <div><span>GEO score</span><b>{e.geoScore ?? "—"}</b></div>
          </div>
        </div>;
      }) : <p className="seo-mut">No per-engine results in the saved Analytics run yet.</p>}</div>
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
