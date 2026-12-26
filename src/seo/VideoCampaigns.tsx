import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCompanyIntelligence } from "@/company-analytics/company-intelligence.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { Copy, Check, ExternalLink, RefreshCw, Download, ArrowLeft, ArrowRight } from "lucide-react";
import { AnalyticsChart } from "./AnalyticsChart";
import { VIDEO_CAMPAIGNS, campaignEvents, campaignStats, campaignDays } from "./video-campaign-data";
import { XVideoResults } from "./XVideoResults";

const METRICS = [{ key: "pageViews", label: "Recorded page views" }, { key: "sessions", label: "Recorded sessions" }, { key: "outboundClicks", label: "Outbound clicks" }, { key: "downloads", label: "Downloads" }] as const;
export function VideoCampaigns() {
  const q = useQuery({ queryKey: ["video-campaign-events"], queryFn: () => getCompanyIntelligence(), staleTime: 60_000 });
  const [campaign, setCampaign] = useState("all"), [source, setSource] = useState("all"), [range, setRange] = useState("30");
  const [start, setStart] = useState(""), [end, setEnd] = useState("");
  const [metric, setMetric] = useState<(typeof METRICS)[number]>(METRICS[0]);
  const [table, setTable] = useState(false), [page, setPage] = useState(1);
  const [copied, setCopied] = useState<string | null>(null), [copyError, setCopyError] = useState(false);
  const snapshot = q.data?.generatedAt ?? "";
  const to = range === "custom" ? end : snapshot.slice(0, 10);
  const from = range === "custom" ? start : snapshot ? new Date(Date.parse(snapshot.slice(0, 10) + "T00:00:00Z") - (Number(range) - 1) * 86400000).toISOString().slice(0, 10) : "";
  const events = q.data?.events ?? [];
  const selected = campaignEvents(events, campaign, source, from, to);
  const stats = campaignStats(selected);
  const sources = [...new Set(events.filter((e) => VIDEO_CAMPAIGNS.some((v) => v.campaign === e.utm_campaign)).map((e) => e.utm_source).filter((s): s is string => !!s))].sort();
  const videos = VIDEO_CAMPAIGNS.filter((v) => campaign === "all" || v.campaign === campaign);
  const pages = Math.max(1, Math.ceil(selected.length / 10)), current = Math.min(page, pages);
  const reset = () => { setCampaign("all"); setSource("all"); setRange("30"); setStart(""); setEnd(""); setPage(1); };
  const invalid = range === "custom" && (!start || !end || start > end);
  function exportCsv() {
    const quote = (s: string | null) => `"${(s ?? "").replaceAll('"', '""')}"`;
    const csv = ["date,campaign,source,medium,event,path", ...selected.map((e) => [e.occurred_at, e.utm_campaign, e.utm_source, e.utm_medium, e.event_type, e.path].map(quote).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = "video-campaign-events.csv"; a.click(); URL.revokeObjectURL(url);
  }
  return <section className="seo-video-campaigns seo-grid" aria-label="Video campaigns">
    <XVideoResults />
    <div className="seo-section-heading"><div><h2>Video campaigns</h2><p className="seo-mut">First-party UTM activity · {snapshot ? `Snapshot ${new Date(snapshot).toLocaleString("en-US")}` : "Loading activity"}</p></div><Button variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw className={q.isFetching ? "animate-spin" : ""} />Refresh activity</Button></div>
    <div className="seo-campaign-filters">
      <KitSelect aria-label="Video campaign" value={campaign} onChange={(e) => { setCampaign(e.target.value); setPage(1); }}><option value="all">Both campaigns</option>{VIDEO_CAMPAIGNS.map((v) => <option key={v.campaign} value={v.campaign}>{v.title}</option>)}</KitSelect>
      <KitSelect aria-label="Campaign source" value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}><option value="all">All sources</option>{sources.map((s) => <option key={s}>{s}</option>)}</KitSelect>
      <KitSelect aria-label="Campaign date range" value={range} onChange={(e) => { setRange(e.target.value); setPage(1); if (!start) setStart(from); if (!end) setEnd(to); }}><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option><option value="custom">Custom dates</option></KitSelect>
      <Button variant="ghost" onClick={reset}>Reset</Button>
      {range === "custom" && <><label>From<Input type="date" aria-label="Campaign start date" value={start} onChange={(e) => { setStart(e.target.value); setPage(1); }} /></label><label>To<Input type="date" aria-label="Campaign end date" value={end} onChange={(e) => { setEnd(e.target.value); setPage(1); }} /></label></>}
    </div>
    {invalid && <p role="alert" className="seo-mut">Choose valid dates with the start on or before the end.</p>}
    {q.error && <p role="alert" className="seo-mut">Campaign activity could not be read. Retry with Refresh activity.</p>}
    {q.data?.events.length === 10000 && <p className="seo-mut">Limited to the latest 10,000 site events; older campaign activity may be missing.</p>}
    <div className="seo-grid g5">{METRICS.map((m) => <section key={m.key} className="seo-card kpi"><div className="l">{m.label}</div><div className="v">{q.data && !invalid ? stats[m.key].toLocaleString("en-US") : "—"}</div><div className="s">{q.data ? `${from} → ${to} · UTC` : "Awaiting recorded activity"}</div></section>)}</div>
    <p className="seo-mut">Recorded activity only, not total audience. Sessions are browser-tab sessions, not unique people. Video plays, completion and watch time are not tracked.</p>
    <div className="seo-section-heading"><h2>Campaign activity</h2><div className="seo-traffic-controls">{METRICS.map((m) => <Button key={m.key} variant="outline" size="sm" aria-pressed={metric.key === m.key} onClick={() => setMetric(m)}>{m.label}</Button>)}<Button variant="outline" size="sm" aria-pressed={!table} onClick={() => setTable(false)}>Charts</Button><Button variant="outline" size="sm" aria-pressed={table} onClick={() => setTable(true)}>Daily data</Button></div></div>
    {q.isLoading ? <p className="seo-mut" role="status">Loading recorded campaign activity…</p> : q.data && !invalid && <div className="seo-grid g2">{videos.map((v) => { const days = campaignDays(selected.filter((e) => e.utm_campaign === v.campaign)); return <section className="seo-campaign-chart" key={v.campaign} aria-label={`${v.title} activity`}><h3>{v.title}</h3>{!days.length ? <div className="seo-campaign-empty"><strong>No recorded activity</strong><p className="seo-mut">No matching UTM events in this date range.</p></div> : table ? <div className="seo-scroll"><table className="seo-t"><thead><tr><th>UTC date</th>{METRICS.map((m) => <th key={m.key} className="r">{m.label}</th>)}</tr></thead><tbody>{days.map((d) => <tr key={d.date}><td>{d.date}</td>{METRICS.map((m) => <td className="r" key={m.key}>{d.values[m.key]}</td>)}</tr>)}</tbody></table></div> : <AnalyticsChart key={v.campaign + metric.key + from + to + source} rows={days} metric={metric} metrics={METRICS} />}</section>; })}</div>}
    <div className="seo-section-heading"><h2>Campaign comparison</h2><Button variant="outline" size="sm" disabled={!selected.length} onClick={exportCsv}><Download />Export CSV</Button></div>
    <div className="seo-scroll"><table className="seo-t"><thead><tr><th>Campaign</th>{METRICS.map((m) => <th key={m.key} className="r">{m.label}</th>)}</tr></thead><tbody>{videos.map((v) => { const s = campaignStats(selected.filter((e) => e.utm_campaign === v.campaign)); return <tr key={v.campaign}><td>{v.title}</td>{METRICS.map((m) => <td key={m.key} className="r">{q.data && !invalid ? s[m.key] : "—"}</td>)}</tr>; })}</tbody></table></div>
    <div className="seo-section-heading"><h2>Recorded events</h2><span className="seo-mut">{selected.length} matching events</span></div>
    <div className="seo-scroll"><table className="seo-t"><thead><tr><th>Time · UTC</th><th>Campaign</th><th>Source / medium</th><th>Event</th><th>Page</th></tr></thead><tbody>{selected.slice((current - 1) * 10, current * 10).map((e) => <tr key={e.id}><td>{e.occurred_at.slice(0, 19).replace("T", " ")}</td><td>{VIDEO_CAMPAIGNS.find((v) => v.campaign === e.utm_campaign)?.title}</td><td>{e.utm_source ?? "—"} / {e.utm_medium ?? "—"}</td><td>{e.event_type.replaceAll("_", " ")}</td><td>{e.path}</td></tr>)}</tbody></table></div>
    <div className="seo-section-heading"><span className="seo-mut">Page {current} of {pages}</span><div className="seo-traffic-controls"><Button variant="outline" size="icon" aria-label="Previous campaign events" disabled={current === 1} onClick={() => setPage(current - 1)}><ArrowLeft /></Button><Button variant="outline" size="icon" aria-label="Next campaign events" disabled={current === pages} onClick={() => setPage(current + 1)}><ArrowRight /></Button></div></div>
    <h2>Campaign links</h2><div className="seo-grid g2">{VIDEO_CAMPAIGNS.map((v) => <article className="seo-card" key={v.campaign}><h3>{v.title}</h3><dl className="seo-campaign-tags"><div><dt>Source</dt><dd>share</dd></div><div><dt>Medium</dt><dd>link</dd></div><div><dt>Campaign</dt><dd>{v.campaign}</dd></div></dl><a className="seo-campaign-url" href={v.url} target="_blank" rel="noreferrer">{v.url}</a><div className="seo-campaign-actions"><Button variant="outline" size="sm" aria-label={`Copy ${v.title} campaign link`} onClick={async () => { setCopyError(false); try { await navigator.clipboard.writeText(v.url); setCopied(v.url); } catch { setCopyError(true); } }}>{copied === v.url ? <Check /> : <Copy />}{copied === v.url ? "Copied" : "Copy link"}</Button><Button asChild variant="ghost" size="sm"><a href={v.url} target="_blank" rel="noreferrer"><ExternalLink />Open video</a></Button></div></article>)}</div>
    {copyError && <p role="alert" className="seo-mut">Could not copy the link. Select the address to copy it manually.</p>}
  </section>;
}