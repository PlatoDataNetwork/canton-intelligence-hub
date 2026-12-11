/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBotric, getLiveAnalyticsHealth, refreshBotricNow, type BotricBundle } from "./botric.functions";
import { NetworkTab } from "./NetworkTab";
import { GeoTab } from "./GeoTab";
import { GeoSummary } from "./GeoSummary";
import { AiPlatformIcon, AiPlatformName, aiPlatformName } from "./AiPlatformIcon";
import "./seo.css";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { Copy, ExternalLink, Check, RefreshCw, ArrowRight } from "lucide-react";
import { TrafficSeries } from "./TrafficSeries";

const eng = aiPlatformName;
const n = (v: any) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const pct = (v: any, d = 1) => (typeof v === "number" ? `${(v * 100).toFixed(d)}%` : "—");
const tone = (s: number) => (s >= 70 ? "good" : s >= 45 ? "warn" : "bad");
const day = (s?: string) => (s ? new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");

const TABS = ["Overview", "GEO", "Network", "Traffic", "Video campaigns", "AI Visibility", "Prompts", "Competitors", "Citations", "Brand Perception", "Site Audit"] as const;
type Tab = (typeof TABS)[number];

function Card({ title, sub, children }: { title?: ReactNode; sub?: ReactNode; children: ReactNode }) {
  return <section className="seo-card">{title && <h3>{title}{sub && <small>{sub}</small>}</h3>}{children}</section>;
}
function Kpi({ l, v, s, cls }: { l: string; v: ReactNode; s?: ReactNode; cls?: string }) {
  return <section className="seo-card kpi"><div className="l">{l}</div><div className={`v ${cls ?? ""}`}>{v}</div>{s && <div className="s">{s}</div>}</section>;
}
function Bar({ v, max = 100 }: { v: number; max?: number }) {
  return <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, (v / (max || 1)) * 100))}%` }} /></div>;
}
function Gauge({ v, label }: { v: number; label?: string }) {
  const r = 50, c = 2 * Math.PI * r;
  return <svg viewBox="0 0 120 120" aria-label={`Score ${v}`}>
    <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
    <circle cx="60" cy="60" r={r} fill="none" stroke={`var(--${tone(v) === "good" ? "lime" : tone(v)})`} strokeWidth="10" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 60 60)" strokeLinecap="round" />
    <text x="60" y="66" textAnchor="middle" fill="var(--ink)" fontSize="28" fontWeight="600">{v}</text>
    {label && <text x="60" y="84" textAnchor="middle" fill="var(--ink3)" fontSize="10">{label}</text>}
  </svg>;
}
function Line({ pts, y }: { pts: any[]; y: string }) {
  if (!pts?.length) return <div className="seo-mut">No data yet.</div>;
  const W = 600, H = 180, P = 22;
  const vals = pts.map((p) => Number(p[y]) || 0);
  const max = Math.max(1, ...vals);
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, pts.length - 1);
  const yy = (v: number) => H - P - (v / max) * (H - 2 * P);
  const d = vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${yy(v)}`).join("");
  return <svg className="seo-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
    <path className="ar" d={`${d}L${x(vals.length - 1)},${H - P}L${x(0)},${H - P}Z`} />
    <path className="ln" d={d} />
    <text x={P} y={12}>{n(max)}</text>
    <text x={P} y={H - 6}>{String(pts[0].date).slice(5)}</text>
    <text x={W - P} y={H - 6} textAnchor="end">{String(pts[pts.length - 1].date).slice(5)}</text>
  </svg>;
}

export function SeoPage() {
  const fn = useServerFn(getBotric);
  const q = useQuery({ queryKey: ["botric"], queryFn: () => fn(), staleTime: 60 * 60_000, gcTime: 24 * 60 * 60_000 });
  const [tab, setTab] = useState<Tab>("Overview");
  const d = q.data;
  const qc = useQueryClient();
  const refreshFn = useServerFn(refreshBotricNow);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const refresh = async () => {
    setBusy(true); setNote(null);
    try { const r = await refreshFn(); setNote(r.message); if (r.ok) await qc.invalidateQueries({ queryKey: ["botric"] }); }
    catch { setNote("Refresh failed; the previous data is still shown."); }
    finally { setBusy(false); }
  };
  return <div className="seo">
    <PageHeader as="header" className="page-head-inset" eyebrow="Canton Signals · Network intelligence" primary="Network Analytics." secondary="How AI and search see us.">
      <div className="seo-snapshot">
        <p className="seo-sub">{d?.workspace?.url ?? "canton.w3ai.io"} · Botric snapshot{d ? ` · ${new Date(d.fetchedAt).toLocaleString("en-US")}` : ""}</p>
        <Button variant="outline" onClick={refresh} disabled={busy}><RefreshCw className={busy ? "animate-spin" : ""} />{busy ? "Refreshing…" : "Refresh now"}</Button>
      </div>
      {note && <p className="seo-refresh-note seo-sub" role="status">{note}</p>}
    </PageHeader>
    <nav className="seo-tabs" role="tablist" aria-label="Analytics views">
      {TABS.map((t) => <Button variant="ghost" key={t} id={`analytics-tab-${t.replaceAll(" ", "-")}`} role="tab" aria-selected={tab === t} aria-controls="analytics-content" onClick={() => setTab(t)}>{t}</Button>)}
    </nav>
    <div id="analytics-content" role="tabpanel" aria-labelledby={`analytics-tab-${tab.replaceAll(" ", "-")}`}>
    {tab === "Video campaigns" ? <VideoCampaigns /> : <>
      {q.isLoading && <div className="canton-loader" style={{ padding: 40, textAlign: "center" }}><span className="spinner" /> Loading…</div>}
      {q.error && <Card title="Couldn't load data"><p className="seo-mut">{String((q.error as Error).message)}</p></Card>}
      {d && <Body tab={tab} d={d} go={setTab} />}
    </>}
    </div>
  </div>;
}

const VIDEO_CAMPAIGNS = [
  { title: "Canton Signals Teaser", campaign: "teaser", url: "https://canton.w3ai.io/video/teaser?utm_source=share&utm_medium=link&utm_campaign=teaser" },
  { title: "Canton InTokenization", campaign: "canton_in_tokenization", url: "https://canton.w3ai.io/videos?video=canton-in-tokenization&utm_source=share&utm_medium=link&utm_campaign=canton_in_tokenization" },
] as const;

function VideoCampaigns() {
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function copy(url: string) {
    setError(null);
    try { await navigator.clipboard.writeText(url); setCopied(url); }
    catch { setError("Couldn't copy the link. Select the address to copy it manually."); }
  }
  return <section className="seo-video-campaigns" aria-label="Video campaigns">
    <h2>Video campaigns</h2>
    <div className="seo-grid g2">
      {VIDEO_CAMPAIGNS.map((video) => <article className="seo-card" key={video.campaign}>
        <h3>{video.title}</h3>
        <dl className="seo-campaign-tags">
          <div><dt>Source</dt><dd>share</dd></div>
          <div><dt>Medium</dt><dd>link</dd></div>
          <div><dt>Campaign</dt><dd>{video.campaign}</dd></div>
        </dl>
        <a className="seo-campaign-url" href={video.url} target="_blank" rel="noreferrer">{video.url}</a>
        <div className="seo-campaign-actions">
          <Button variant="outline" size="sm" onClick={() => void copy(video.url)} aria-label={`Copy ${video.title} campaign link`}>
            {copied === video.url ? <Check /> : <Copy />}{copied === video.url ? "Copied" : "Copy link"}
          </Button>
          <Button asChild variant="ghost" size="sm"><a href={video.url} target="_blank" rel="noreferrer"><ExternalLink />Open video</a></Button>
        </div>
      </article>)}
    </div>
    {error && <p className="seo-mut" role="alert">{error}</p>}
    {copied && <span className="sr-only" role="status">Campaign link copied.</span>}
  </section>;
}

function Body({ tab, d, go }: { tab: Tab; d: BotricBundle; go: (t: Tab) => void }) {
  switch (tab) {
    case "Overview": return <Overview d={d} go={go} />;
    case "AI Visibility": return <Visibility d={d} />;
    case "Prompts": return <Prompts d={d} />;
    case "Competitors": return <Competitors d={d} />;
    case "Citations": return <Citations d={d} />;
    case "Brand Perception": return <Brand d={d} />;
    case "Traffic": return <GA d={d} />;
    case "Site Audit": return <Audit d={d} />;
    case "Network": return <NetworkTab />;
    case "GEO": return <GeoTab d={d} />;
    case "Video campaigns": return <VideoCampaigns />;
  }
}

function LiveDeploymentHealth() {
  const check = useServerFn(getLiveAnalyticsHealth);
  const q = useQuery({ queryKey: ["live-analytics-health"], queryFn: () => check(), staleTime: 60_000, refetchOnWindowFocus: true });
  const health = q.data;
  return <section className={`seo-health ${health?.active ? "is-active" : ""}`} aria-live="polite">
    <div>
      <b>Live-site deployment</b>
      <span className="seo-health-status">{q.isLoading ? "Checking canton.w3ai.io…" : health?.active ? "Analytics fix active on Vercel" : "Latest Vercel deployment needed"}</span>
      <p>{health?.detail ?? "Checking the live domain for the Analytics connection fix."}</p>
      {health && <small>Checked {new Date(health.checkedAt).toLocaleString("en-US")}{health.dataFetchedAt ? ` · Analytics data ${new Date(health.dataFetchedAt).toLocaleString("en-US")}` : ""}</small>}
    </div>
    <Button variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching}><RefreshCw />{q.isFetching ? "Checking…" : "Check again"}</Button>
  </section>;
}

function Overview({ d, go }: { d: BotricBundle; go: (t: Tab) => void }) {
  const v = d.visibility ?? {}, a = d.audit ?? {}, g = d.ga4?.overview ?? {}, s = d.gsc?.summaryKpis ?? {};
  const sov = d.competitors?.overview?.shareOfVoice;
  return <div className="seo-grid">
    <TrafficSeries rows={d.ga4?.trend ?? []} startDate={d.ga4?.range?.startDate ?? ""} endDate={d.ga4?.range?.endDate ?? ""} />
    <Card title="AI assistant traffic" sub={`${n(d.aiTraffic?.totals?.sessions)} AI sessions of ${n(d.aiTraffic?.totals?.totalSessions)} · saved period`}><Line pts={d.aiTraffic?.trend ?? []} y="totalSessions" /></Card>
    <div className="seo-section-heading"><h2>Performance summary</h2><span className="seo-mut">Latest saved results · full reporting periods</span></div>
    <div className="seo-grid g5">
      <Kpi l="AI mention rate" v={`${v.mentionRate ?? "—"}%`} s={`${v.promptsTested ?? 0} prompts · 5 engines`} />
      <Kpi l="Share of voice" v={`${sov?.pct ?? "—"}%`} s={`Rank #${d.competitors?.overview?.rank?.position ?? "—"} of ${d.competitors?.overview?.rank?.of ?? "—"}`} />
      <Kpi l="Site audit fixes" v={a.totalIssues ?? "—"} s={`${a.criticalIssues ?? 0} critical`} cls={a.criticalIssues ? "warn" : ""} />
      <Kpi l="Visitors · 30d" v={n(g.activeUsers)} s={`${n(g.sessions)} sessions`} />
      <Kpi l="Search clicks · 30d" v={n(s.clicks)} s={`${n(s.impressions)} impressions`} />
    </div>
    <GeoSummary d={d} />
    <div className="seo-grid g2">
      <Card title="AI Visibility (GEO)" sub={`last run ${day(v.completedAt)}`}>
        <div className="gauge"><Gauge v={v.geoScore ?? 0} label="GEO score" />
          <div><b className={tone(v.geoScore ?? 0)}>{(v.geoScore ?? 0) >= 70 ? "Strong" : (v.geoScore ?? 0) >= 45 ? "Fair" : "Needs improvement"}</b>
            <p className="seo-mut">{n(v.citationsNamingYou)} of {n(v.totalCitations)} AI sources cite you · sentiment {v.sentiment?.label} ({v.sentiment?.score})</p>
            <Button variant="link" size="sm" onClick={() => go("AI Visibility")}>AI Visibility<ArrowRight /></Button></div></div>
      </Card>
      <Card title="Site Audit" sub={`${a.pagesAnalyzed ?? 0} pages · ${day(a.createdAt)}`}>
        <div className="gauge gauge-top"><Gauge v={a.score ?? 0} label={`Grade ${a.grade ?? ""}`} />
          <table className="seo-t"><tbody>{(a.categories ?? []).slice(0, 6).map((c: any) => <tr key={c.category}><td>{label(c.category)}</td><td style={{ width: "40%" }}><Bar v={c.score ?? 0} /></td><td className="r">{c.score ?? "—"}</td></tr>)}</tbody></table></div>
      </Card>
    </div>
    <div className="seo-grid g2">
      <Card title="Top prompts mentioning you" sub={<Button variant="link" size="sm" onClick={() => go("Prompts")}>View all<ArrowRight /></Button>}><PromptTable rows={d.prompts.slice(0, 6)} /></Card>
      <Card title="Sites citing you" sub={<Button variant="link" size="sm" onClick={() => go("Citations")}>View all<ArrowRight /></Button>}><SourceTable rows={(d.citations?.sources ?? []).slice(0, 6)} /></Card>
    </div>
    <LiveDeploymentHealth />
  </div>;
}

const label = (k: string) => k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace("Ai ", "AI ").replace("Jsonld", "JSON-LD");

function Visibility({ d }: { d: BotricBundle }) {
  const v = d.visibility ?? {}, s = d.sentiment ?? {};
  const geo = v.geoScore ?? 0;
  return <div className="seo-grid">
    <div className="seo-grid g5">
      <Kpi l="GEO score" v={geo} s={geo >= 70 ? "Strong" : geo >= 45 ? "Fair" : "Needs improvement"} cls={tone(geo)} />
      <Kpi l="Prompts tested" v={v.promptsTested ?? "—"} s="on 5 AI platforms" />
      <Kpi l="AI mentions" v={`${v.totalMentions ?? "—"}/${(v.promptsTested ?? 0) * 5}`} s={`${v.mentionRate ?? "—"}% mention rate`} />
      <Kpi l="Citations naming you" v={`${n(v.citationsNamingYou)}/${n(v.totalCitations)}`} s="AI sources" />
      <Kpi l="Sentiment" v={v.sentiment?.score ?? "—"} s={v.sentiment?.label} />
    </div>
    <div className="seo-grid g2">
      <Card title="AI platform scores"><table className="seo-t"><tbody>{(v.engines ?? []).map((e: any) => <tr key={e.engine}><td><AiPlatformName engine={e.engine} /></td><td style={{ width: "45%" }}><Bar v={e.geoScore ?? 0} /></td><td className={`r ${tone(e.geoScore ?? 0)}`}>{e.geoScore ?? "—"}</td><td className="r seo-mut">{e.mentioned}/{e.total} mentions</td></tr>)}</tbody></table></Card>
      <Card title="Sentiment by prompt type" sub={`${s.answersAnalyzed ?? 0} answers analysed`}><table className="seo-t"><tbody>
        {Object.entries(s.breakdown?.by_intent_type ?? {}).map(([k, x]: any) => <tr key={k}><td>{label(k)}</td><td style={{ width: "45%" }}><Bar v={x.avg_score} /></td><td className="r">{x.avg_score}</td><td className="r seo-mut">{x.intent_count} prompts</td></tr>)}</tbody></table></Card>
    </div>
    {d.changes?.prompts?.length ? <Card title="Changes since previous run"><pre className="seo-mut">{JSON.stringify(d.changes.counts)}</pre></Card> : <Card title="Changes since previous run"><p className="seo-mut">This is the first run, so there's nothing to compare yet.</p></Card>}
  </div>;
}

function PromptTable({ rows }: { rows: any[] }) {
  return <div className="seo-scroll"><table className="seo-t"><thead><tr><th>Prompt</th><th>Engines</th><th className="r">Competitors</th></tr></thead><tbody>
    {rows.map((p) => <tr key={p.intentId}><td>{p.prompt}<div><span className="chip">{p.category}</span></div></td>
      <td><div className="platform-dots">{(p.engines ?? []).map((e: any) => <span key={e.engine} className={e.mentioned ? "on" : ""} title={`${eng(e.engine)}: ${e.mentioned ? "mentioned" : "not mentioned"}`} aria-label={`${eng(e.engine)}: ${e.mentioned ? "mentioned" : "not mentioned"}`}><AiPlatformIcon engine={e.engine} size={17} /></span>)}</div><div className="seo-mut">{p.mentionedByEngines}/5</div></td>
      <td className="r">{p.competitors?.length ?? 0}</td></tr>)}</tbody></table></div>;
}
function Prompts({ d }: { d: BotricBundle }) {
  return <Card title="Prompts tracked" sub={`${d.prompts.length} prompts · platform icons show which of the 5 AI engines mention you`}><PromptTable rows={d.prompts} /></Card>;
}

function Competitors({ d }: { d: BotricBundle }) {
  const c = d.competitors ?? {}, o = c.overview ?? {};
  const brands = c.shareOfVoice?.brands ?? [];
  const bench = c.benchmark ?? [];
  const models = Object.keys(bench[0]?.perModel ?? {});
  return <div className="seo-grid">
    <div className="seo-grid g5">
      <Kpi l="Your rank" v={`#${o.rank?.position ?? "—"}`} s={`of ${o.rank?.of ?? "—"} by share of voice`} />
      <Kpi l="Share of voice" v={`${o.shareOfVoice?.pct ?? "—"}%`} s={`${o.shareOfVoice?.mentions} of ${o.shareOfVoice?.totalMentions} mentions`} />
      <Kpi l="Competitors found" v={o.competitorsFound ?? "—"} s={`${o.deepAnalyzed} analysed in depth`} />
      <Kpi l="Comparable GEO score" v={o.comparableGeoScore ?? "—"} s="Benchmarked against peers" />
    </div>
    <Card title="Share of voice"><table className="seo-t"><tbody>{brands.map((b: any) => <tr key={b.name} className={b.isTarget ? "me" : ""}><td>{b.name}<div className="seo-mut">{b.domain}</div></td><td style={{ width: "45%" }}><Bar v={b.pct} max={brands[0]?.pct} /></td><td className="r">{b.pct}%</td><td className="r">{b.mentions}</td></tr>)}</tbody></table></Card>
    <Card title="Where you rank vs competitors" sub="GEO score per AI engine"><div className="seo-scroll"><table className="seo-t"><thead><tr><th>Company</th>{models.map((m) => <th key={m} className="r"><AiPlatformName engine={m} /></th>)}<th className="r">Overall</th></tr></thead><tbody>
      {bench.map((b: any) => <tr key={b.key} className={b.isTarget ? "me" : ""}><td>{b.name}</td>{models.map((m) => <td key={m} className="r">{b.perModel?.[m]?.geoScore ?? "—"}</td>)}<td className="r">{b.geoScore}</td></tr>)}</tbody></table></div></Card>
  </div>;
}

function SourceTable({ rows }: { rows: any[] }) {
  const max = rows[0]?.citations ?? 1;
  return <table className="seo-t"><tbody>{rows.map((s) => <tr key={s.domain}><td><a href={`https://${s.domain}`} target="_blank" rel="noreferrer">{s.domain}</a><div className="seo-mut">{s.status?.replace(/-/g, " ")}</div></td><td style={{ width: "35%" }}><Bar v={s.citations} max={max} /></td><td className="r">{s.citations}</td></tr>)}</tbody></table>;
}
function Citations({ d }: { d: BotricBundle }) {
  const c = d.citations ?? {}, b = c.buckets ?? {};
  return <div className="seo-grid">
    <div className="seo-grid g5">
      <Kpi l="Citations" v={n(c.totals?.citations)} s={`${n(c.totals?.uniqueUrls)} URLs · ${n(c.totals?.domains)} sites`} />
      <Kpi l="Earned" v={n(b.earned?.citations)} s={`${b.earned?.domains} sites name you`} cls="good" />
      <Kpi l="Owned" v={n(b.owned?.citations)} s="Your own pages cited" />
      <Kpi l="Competitor only" v={n(b.competitorOnly?.citations)} s={`${b.competitorOnly?.domains} sites`} cls="warn" />
      <Kpi l="Unclaimed" v={n(b.unclaimed?.citations)} s={`${b.unclaimed?.domains} sites to win`} />
    </div>
    <Card title="Sites AI engines cite" sub="Most cited first"><SourceTable rows={(c.sources ?? []).slice(0, 60)} /></Card>
  </div>;
}

function Brand({ d }: { d: BotricBundle }) {
  const b = d.brand ?? {}, h = b.headline ?? {};
  return <div className="seo-grid">
    <div className="seo-grid g2">
      <Card title="Positioning clarity"><div className="kpi"><div className="v good">{h.positioning_clarity_percent}%</div><div className="s">{h.positioning_clarity?.passed}/{h.positioning_clarity?.total_checks} checks · {h.engines_scored} engines scored</div></div><Bar v={h.positioning_clarity_percent ?? 0} /></Card>
      <Card title="Your brand profile"><p className="seo-mut" style={{ lineHeight: 1.6 }}><b>{b.businessProfile?.business_name}</b> · {b.businessProfile?.summary}</p></Card>
    </div>
    <div className="seo-grid g3">{(b.engines ?? []).map((e: any) => <Card key={e.engine} title={<AiPlatformName engine={e.engine} />} sub={`${e.passed}/${e.totalChecks}`}><p className="seo-mut" style={{ lineHeight: 1.6 }}>{e.saysSummary}</p></Card>)}</div>
    <Card title="Check by check"><div className="seo-scroll"><table className="seo-t"><thead><tr><th>Check</th>{Object.keys(b.grid?.[0]?.verdicts ?? {}).map((k) => <th key={k}><AiPlatformName engine={k} /></th>)}</tr></thead><tbody>
      {(b.grid ?? []).map((g: any) => <tr key={g.dimension}><td>{g.label}<div className="seo-mut">{g.checks}</div></td>{Object.entries(g.verdicts ?? {}).map(([k, v]: any) => <td key={k} className={v?.verdict === "pass" ? "good" : v?.verdict === "fail" ? "bad" : "warn"}>{v?.verdict ?? "—"}</td>)}</tr>)}</tbody></table></div></Card>
    <Card title="Accuracy flags" sub={`${h.accuracy_flags?.total ?? 0} open`}><div className="seo-list">{(b.flags ?? []).map((f: any) => <div className="seo-item" key={f.id}><b>{label(f.dimension)}</b> <span className="chip">{f.severity}</span>{(f.byEngine ?? []).slice(0, 2).map((x: any) => <p key={x.engine}><span className="ai-platform-quote"><AiPlatformIcon engine={x.engine} /><i>{eng(x.engine)}:</i></span> “{x.theySaid}”</p>)}<p className="seo-mut">Profile says: {f.bpSays}</p></div>)}</div></Card>
  </div>;
}

function Audit({ d }: { d: BotricBundle }) {
  const a = d.audit ?? {}, dm = a.domain ?? {};
  const pages = (d.issues ?? []).flatMap((c: any) => (c.pages ?? []).flatMap((p: any) => (p.issues ?? []).map((i: any) => ({ ...i, url: p.url, cat: c.name }))));
  const byIssue = new Map<string, any>();
  for (const i of pages) { const k = i.issue; const e = byIssue.get(k) ?? { ...i, urls: [] as string[] }; e.urls.push(i.url); byIssue.set(k, e); }
  const order: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, advisory: 4 };
  const issues = [...byIssue.values()].sort((x, y) => (order[x.priority] ?? 9) - (order[y.priority] ?? 9));
  return <div className="seo-grid">
    <div className="seo-grid g5">
      <Kpi l="Audit score" v={a.score} s={`Grade ${a.grade}`} cls={tone(a.score ?? 0)} />
      <Kpi l="Pages analysed" v={a.pagesAnalyzed} s={`${dm.siteHealth?.healthy ?? 0} healthy`} />
      <Kpi l="Issues" v={a.totalIssues} s={`${a.criticalIssues} critical`} />
      <Kpi l="AI crawlers allowed" v={`${dm.aiCrawlability?.allowed ?? "—"}/${dm.aiCrawlability?.total_checked ?? "—"}`} s="AI bots that may read the site" />
      <Kpi l="Security" v={dm.security?.score ?? "—"} s={dm.security?.protocol} />
    </div>
    <div className="seo-grid g2">
      <Card title="Category scores"><table className="seo-t"><tbody>{(a.categories ?? []).map((c: any) => <tr key={c.category}><td>{label(c.category)}</td><td style={{ width: "45%" }}><Bar v={c.score ?? 0} /></td><td className={`r ${tone(c.score ?? 0)}`}>{c.score ?? "—"}</td><td className="r seo-mut">{c.pagesWithIssues} pages</td></tr>)}</tbody></table></Card>
      <Card title="Site files"><table className="seo-t"><tbody>
        <tr><td>robots.txt</td><td className="r">{dm.robotsTxt?.score ?? "—"}</td></tr>
        <tr><td>Sitemap</td><td className="r">{dm.siteFiles?.sitemap?.found ? <span className="good">found</span> : <span className="bad">missing</span>}</td></tr>
        <tr><td>llms.txt</td><td className="r">{dm.siteFiles?.llms_txt?.found ? <span className="good">valid</span> : <span className="warn">not valid</span>}</td></tr>
        <tr><td>llms-full.txt</td><td className="r">{dm.siteFiles?.llms_full_txt?.found ? <span className="good">valid</span> : <span className="warn">not valid</span>}</td></tr>
        </tbody></table><p className="seo-mut">{dm.aiCrawlability?.summary}</p></Card>
    </div>
    <Card title="Issues to fix" sub={`${issues.length} distinct issues`}><div className="seo-list">{issues.map((i) => <div className="seo-item" key={i.issue}><b>{i.issue}</b> <span className="chip">{i.priority}</span><span className="chip">{i.cat}</span><span className="chip">{i.urls.length} pages</span><p>{i.issue_description}</p>{i.how_to_fix?.[0] && <p className="seo-mut">Fix: {i.how_to_fix.join(" ")}</p>}</div>)}</div></Card>
  </div>;
}

/** Builds a Markdown copy of the Recommendations tab and downloads it. */
function downloadRecsMd(r: any, d: BotricBundle) {
  const lines: string[] = ["# Canton Signals — AI Search Recommendations", "", `Exported ${new Date().toLocaleString()}${(d as any).fetchedAt ? ` · data from ${new Date((d as any).fetchedAt).toLocaleString()}` : ""}`, ""];
  lines.push("## Recommendations", "");
  for (const x of r.recommendations?.recommendations ?? []) {
    lines.push(`### ${x.action}`, "", `- Impact: ${x.impact ?? "—"}`, `- Effort: ${x.effort ?? "—"}`);
    if (x.timeline) lines.push(`- Timeline: ${x.timeline}`);
    lines.push("");
    if (x.why) lines.push(x.why, "");
    if (x.details) lines.push(x.details, "");
    if (x.competitor_example) lines.push(`_Competitor example:_ ${x.competitor_example}`, "");
  }
  lines.push("## Content gaps", "");
  for (const g of r.contentGaps?.gaps ?? []) lines.push(`- **${g.gap}** (${g.impact ?? "—"}) — ${g.why_it_matters ?? ""}`);
  lines.push("", "## Action plan", "");
  for (const [k, items] of Object.entries(r.actionPlan?.timeline_based_plan ?? {})) {
    lines.push(`### ${label(k)}`, "");
    for (const x of Array.isArray(items) ? items : []) lines.push(`- ${(x as any).action}`);
    lines.push("");
  }
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `canton-signals-recommendations-${new Date().toISOString().slice(0, 10)}.md`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function Recs({ d }: { d: BotricBundle }) {
  const r = d.recs ?? {};
  const plan = r.actionPlan?.timeline_based_plan ?? {};
  return <div className="seo-grid">
    <div style={{ display: "flex", justifyContent: "flex-end" }}>
      <button type="button" className="seo-refresh" onClick={() => downloadRecsMd(r, d)}>Download .md</button>
    </div>
    <Card title="Recommendations" sub={`${r.recommendations?.recommendations?.length ?? 0} actions`}><div className="seo-list">{(r.recommendations?.recommendations ?? []).map((x: any) => <div className="seo-item" key={x.recommendation_id ?? x.action}><b>{x.action}</b> <span className="chip">impact {x.impact}</span><span className="chip">effort {x.effort}</span>{x.timeline && <span className="chip">{x.timeline}</span>}<p>{x.why}</p>{x.competitor_example && <p className="seo-mut">Competitor example: {x.competitor_example}</p>}</div>)}</div></Card>
    <div className="seo-grid g2">
      <Card title="Content gaps"><div className="seo-list">{(r.contentGaps?.gaps ?? []).map((g: any) => <div className="seo-item" key={g.gap_id ?? g.gap}><b>{g.gap}</b> <span className="chip">{g.impact}</span><p>{g.why_it_matters}</p></div>)}</div></Card>
      <Card title="Action plan"><div className="seo-list">{Object.entries(plan).map(([k, items]: any) => <div className="seo-item" key={k}><b>{label(k)}</b>{(Array.isArray(items) ? items : []).map((x: any, i: number) => <p key={i}>• {x.action}</p>)}</div>)}</div></Card>
    </div>
  </div>;
}

function GA({ d }: { d: BotricBundle }) {
  const g = d.ga4 ?? {}, o = g.overview ?? {};
  const mins = Math.floor((o.averageSessionDuration ?? 0) / 60), secs = Math.round((o.averageSessionDuration ?? 0) % 60);
  return <div className="seo-grid">
    <TrafficSeries rows={g.trend ?? []} startDate={g.range?.startDate ?? ""} endDate={g.range?.endDate ?? ""} />
    <h2 className="seo-traffic-summary">Full-period summary</h2>
    <div className="seo-sub">Google Analytics · {g.property?.displayName} · {g.range?.startDate} → {g.range?.endDate}</div>
    <div className="seo-grid g5">
      <Kpi l="Active users" v={n(o.activeUsers)} s={`${n(o.newUsers)} new`} />
      <Kpi l="Sessions" v={n(o.sessions)} />
      <Kpi l="Page views" v={n(o.screenPageViews)} />
      <Kpi l="Engagement rate" v={pct(o.engagementRate)} s={`Bounce ${pct(o.bounceRate)}`} />
      <Kpi l="Avg. session" v={`${mins}m ${secs}s`} />
    </div>
    <div className="seo-grid g2">
      <Card title="Channels"><table className="seo-t"><thead><tr><th>Channel</th><th className="r">Sessions</th><th className="r">Users</th><th className="r">Engaged</th></tr></thead><tbody>{(g.channels ?? []).map((c: any) => <tr key={c.channel}><td>{c.channel}</td><td className="r">{n(c.sessions)}</td><td className="r">{n(c.activeUsers)}</td><td className="r">{pct(c.engagementRate, 0)}</td></tr>)}</tbody></table></Card>
      <Card title="Countries"><table className="seo-t"><thead><tr><th>Country</th><th className="r">Users</th><th className="r">Sessions</th></tr></thead><tbody>{(g.countries ?? []).slice(0, 10).map((c: any) => <tr key={c.country}><td>{c.country}</td><td className="r">{n(c.activeUsers)}</td><td className="r">{n(c.sessions)}</td></tr>)}</tbody></table></Card>
    </div>
    <Card title="Top pages"><div className="seo-scroll"><table className="seo-t"><thead><tr><th>Page</th><th className="r">Views</th><th className="r">Users</th><th className="r">Bounce</th></tr></thead><tbody>{(g.pages ?? []).map((p: any) => <tr key={p.pagePath}><td>{p.pageTitle}<div className="seo-mut">{p.pagePath}</div></td><td className="r">{n(p.screenPageViews)}</td><td className="r">{n(p.activeUsers)}</td><td className="r">{pct(p.bounceRate, 0)}</td></tr>)}</tbody></table></div></Card>
    <div className="seo-grid g2">
      <Card title="Sources"><table className="seo-t"><tbody>{(g.sources ?? []).map((s: any) => <tr key={s.sourceMedium}><td>{s.sourceMedium}</td><td className="r">{n(s.sessions)}</td></tr>)}</tbody></table></Card>
      <Card title="Events"><table className="seo-t"><tbody>{(g.events ?? []).map((e: any) => <tr key={e.eventName}><td>{e.eventName}</td><td className="r">{n(e.eventCount)}</td><td className="r seo-mut">{n(e.activeUsers)} users</td></tr>)}</tbody></table></Card>
    </div>
    <VideoCampaigns />
  </div>;
}

