import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getXData, getXPosts, refreshXData } from "./x-data.functions";
import { engagementOf, newestFirst, ownPost, videoViews, type XHistoryPost } from "./x-history";
import { INITIAL_FILTERS, KIND_LABEL, filterHistory, followerTrend, headline, postsCsv, topPosts, trend, whatWorks, type Covered, type Group, type HistoryFilters, type Unit } from "./x-insights";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { RefreshCw, Download, ArrowLeft, ArrowRight, ExternalLink, List, LayoutGrid, BadgeCheck } from "lucide-react";
import "./x-data.css";

export const xDataQuery = queryOptions({ queryKey: ["x-data"], queryFn: () => getXData(), staleTime: 5 * 60_000 });
const fmt = (n: number | null | undefined, digits = 0) => (n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits }));
const pct = (n: number | null) => (n == null ? "—" : `${(n * 100).toFixed(2)}%`);
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";
const joined = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : null);
const PAGE_SIZES = [25, 50, 100] as const;

function Stat({ label, value, note }: { label: string; value: string; note?: string | undefined }) {
  return <div className="xd-stat"><small>{label}</small><b>{value}</b>{note && <p>{note}</p>}</div>;
}
/** A figure that only some posts carry says how many it covers. */
const coverNote = (c: Covered, of: number, what = "posts") => (c.value === null ? "Not returned by X" : c.covered < of ? `${fmt(c.covered)} of ${fmt(of)} ${what}` : undefined);

function download(csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "cantonsignals-x-posts.csv"; a.click(); URL.revokeObjectURL(url);
}

function LineChart({ points, label }: { points: Array<{ key: string; value: number }>; label: string }) {
  if (points.length < 2) return <p className="xd-subtle">Not enough data in this period for a trend yet.</p>;
  const max = Math.max(1, ...points.map((p) => p.value)), min = Math.min(...points.map((p) => p.value));
  const lo = label === "Followers" ? min : 0, span = Math.max(1, max - lo);
  const xy = points.map((p, i) => ({ ...p, x: 48 + (i * 904) / (points.length - 1), y: 180 - ((p.value - lo) * 152) / span }));
  return <svg className="xd-chart" viewBox="0 0 1000 220" role="img" aria-label={`${label} over time`}>
    {[0, 0.5, 1].map((v) => <g key={v}><line x1="48" x2="952" y1={180 - v * 152} y2={180 - v * 152} /><text x="0" y={184 - v * 152}>{fmt(Math.round(lo + span * v))}</text></g>)}
    <path d={xy.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ")} />
    {xy.map((p) => <circle key={p.key} cx={p.x} cy={p.y} r="3"><title>{`${p.key}: ${fmt(p.value)} ${label.toLowerCase()}`}</title></circle>)}
    <text x="48" y="212">{points[0]?.key}</text><text x="952" y="212" textAnchor="end">{points.at(-1)?.key}</text>
  </svg>;
}

function Bars({ rows, title }: { rows: Group[]; title: string }) {
  const max = Math.max(1, ...rows.map((r) => r.avgEngagement ?? 0));
  return <div className="xd-bars" role="table" aria-label={title}>
    {rows.map((r) => <div key={r.label} className="xd-bar" role="row" title={`${r.label}: ${r.posts} posts, ${fmt(r.avgEngagement, 1)} average engagements`}>
      <span role="cell">{r.label}</span><i role="presentation"><em style={{ width: `${((r.avgEngagement ?? 0) / max) * 100}%` }} /></i><b role="cell">{fmt(r.avgEngagement, 1)}</b><small role="cell">{fmt(r.posts)}</small>
    </div>)}
  </div>;
}

function GroupTable({ rows, label }: { rows: Group[]; label: string }) {
  return <div className="xd-table-scroll"><table className="xd-table"><thead><tr><th>{label}</th><th className="num">Posts</th><th className="num">Avg engagements</th><th className="num">Avg impressions</th></tr></thead>
    <tbody>{rows.map((r) => <tr key={r.label}><td className="xd-term">{r.label}</td><td className="num">{fmt(r.posts)}</td><td className="num">{fmt(r.avgEngagement, 1)}</td><td className="num">{fmt(r.avgImpressions, 0)}</td></tr>)}</tbody></table></div>;
}

export function XDataPage({ tabs }: { tabs?: ReactNode } = {}) {
  const { data } = useSuspenseQuery(xDataQuery);
  const qc = useQueryClient();
  const fetchPosts = useServerFn(getXPosts);
  const refresh = useServerFn(refreshXData);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // The page gets the newest 200 posts with the account, then pages in every older stored post so search, sort and CSV cover all of them.
  const [older, setOlder] = useState<{ posts: XHistoryPost[]; done: boolean; failed: boolean }>({ posts: [], done: !data.nextBefore, failed: false });
  useEffect(() => {
    let live = true;
    setOlder({ posts: [], done: !data.nextBefore, failed: false });
    (async () => {
      let before = data.nextBefore;
      while (live && before) {
        try {
          const page = await fetchPosts({ data: { before, limit: 1000 } });
          if (!live) return;
          setOlder((o) => ({ ...o, posts: [...o.posts, ...page.posts] }));
          before = page.nextBefore;
        } catch { if (live) setOlder((o) => ({ ...o, failed: true, done: true })); return; }
      }
      if (live) setOlder((o) => ({ ...o, done: true }));
    })();
    return () => { live = false; };
  }, [data.nextBefore, data.generatedAt, fetchPosts]);
  const all = useMemo(() => { const seen = new Map<string, XHistoryPost>(); for (const p of [...data.posts, ...older.posts]) if (!seen.has(p.id)) seen.set(p.id, p); return [...seen.values()].sort(newestFirst); }, [data.posts, older.posts]);

  const [filters, setFilters] = useState<HistoryFilters>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<(typeof PAGE_SIZES)[number]>(25);
  const [view, setView] = useState<"table" | "cards">("table");
  const [unit, setUnit] = useState<Unit>("day");
  const [metric, setMetric] = useState<"impressions" | "engagements" | "posts" | "followers">("impressions");
  const [detail, setDetail] = useState<XHistoryPost | null>(null);
  const update = (patch: Partial<HistoryFilters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const snapshot = data.generatedAt;
  const posts = useMemo(() => filterHistory(all, filters, snapshot), [all, filters, snapshot]);
  const periodPosts = useMemo(() => filterHistory(all, { ...filters, sort: "recent" }, snapshot), [all, filters, snapshot]);
  const h = useMemo(() => headline(periodPosts), [periodPosts]);
  const series = useMemo(() => trend(periodPosts, unit), [periodPosts, unit]);
  const followers = useMemo(() => followerTrend(data.audience, unit), [data.audience, unit]);
  const best = useMemo(() => topPosts(periodPosts), [periodPosts]);
  const works = useMemo(() => whatWorks(periodPosts), [periodPosts]);
  const a = data.account, st = data.status;
  const pages = Math.max(1, Math.ceil(posts.length / perPage));
  const current = Math.min(page, pages);
  const shown = posts.slice((current - 1) * perPage, current * perPage);
  const invalidRange = filters.days === "custom" && (!filters.start || !filters.end || filters.start > filters.end);
  const onX = st.accountPosts;
  const adding = !st.backfillDone || !older.done;
  const history = `${fmt(all.length)} of ${fmt(onX ?? st.storedPosts)} posts loaded${adding ? ", more is being added" : ""}${onX !== null && onX > st.backfillCap && st.backfillDone ? ` · X gives access to about the newest ${fmt(st.backfillCap)}` : ""}${older.failed ? " · older posts could not be loaded right now" : ""}`;
  const chart = metric === "followers" ? followers.map((f) => ({ key: f.key, value: f.followers })) : series.map((s) => ({ key: s.key, value: s[metric] }));

  const doRefresh = async () => {
    setBusy(true); setMessage(null);
    try {
      const { refresh: outcome, ...next } = await refresh();
      qc.setQueryData(xDataQuery.queryKey, next);
      setMessage(!outcome ? "Refresh finished." : outcome.stopped ? `Reads are paused: ${outcome.stopped}. The last good data is shown.` : outcome.error ? `Not refreshed: ${outcome.error}` : !outcome.ran && outcome.skipped ? `Not refreshed: ${outcome.skipped}.` : "Refreshed from X.");
    } catch { setMessage("Refresh failed. The previous data is still shown."); }
    finally { setBusy(false); }
  };

  return <div className="site intel-app-shell"><main>
    <PageHeader className="xd-head" eyebrow="Canton Signals · X analytics" primary="X Data." secondary="@CantonSignals.">
      <p className="site-page-lede !mt-4">{history} · updated {when(snapshot)}</p>
      <button type="button" className="page-pin-btn xd-refresh-button" disabled={busy} onClick={doRefresh}><RefreshCw className={busy ? "animate-spin" : ""} />{busy ? "Refreshing…" : "Refresh data"}</button>
    </PageHeader>
    {tabs}
    <div className="xd-workspace">
      {message && <p role="status" className="xd-subtle mb-4">{message}</p>}
      {st.stopped && <p role="alert" className="xd-notice">X reads are paused until {when(st.stopped.until)}: {st.stopped.reason}. The last good data is shown.</p>}
      {st.notes.map((n) => <p key={n} className="xd-subtle mb-2">{n}</p>)}

      {a && <section className="xd-profile" aria-label="Account">
        {a.avatar && <img className="xd-avatar-lg" src={a.avatar.replace("_normal", "_200x200")} alt="" width={72} height={72} />}
        <div className="xd-profile-main">
          <h2>{a.name ?? "Canton Signals"}{a.verified && <BadgeCheck className="xd-verified" aria-label="Verified" />}</h2>
          <a href={`https://x.com/${a.handle}`} target="_blank" rel="noreferrer">@{a.handle}<ExternalLink /></a>
          {a.description && <p>{a.description}</p>}
          <div className="xd-profile-facts">
            {([["Followers", a.followers], ["Following", a.following], ["Total posts", a.postCount], ["Listed", a.listed], ["Likes", a.likes], ["Media", a.media]] as const).filter(([, v]) => v !== null).map(([l, v]) => <span key={l}><b>{fmt(v)}</b> {l.toLowerCase()}</span>)}
            {joined(a.createdAt) && <span>Joined {joined(a.createdAt)}</span>}
            {a.verified !== null && <span>{a.verified ? "Verified" : "Not verified"}</span>}
          </div>
        </div>
      </section>}

      <div className="xd-filters" aria-label="Post filters">
        <div className="xd-search"><Input type="search" aria-label="Search posts" placeholder="Search posts, hashtags or mentions" value={filters.query} onChange={(e) => update({ query: e.target.value })} /></div>
        <KitSelect aria-label="Period" value={filters.days} onChange={(e) => update({ days: e.target.value, start: filters.start || snapshot.slice(0, 10), end: filters.end || snapshot.slice(0, 10) })}><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All stored posts</option><option value="custom">Custom dates</option></KitSelect>
        <KitSelect aria-label="Post type" value={filters.kind} onChange={(e) => update({ kind: e.target.value })}><option value="all">All types</option><option value="own">Own posts (no reposts)</option><option value="post">Original posts</option><option value="reply">Replies</option><option value="quote">Quotes</option><option value="repost">Reposts</option></KitSelect>
        <Button variant="ghost" size="sm" onClick={() => update(INITIAL_FILTERS)}>Reset</Button>
        {filters.days === "custom" && <><label>From<Input type="date" aria-label="Start date" value={filters.start} onChange={(e) => update({ start: e.target.value })} /></label><label>To<Input type="date" aria-label="End date" value={filters.end} onChange={(e) => update({ end: e.target.value })} /></label></>}
      </div>
      {invalidRange && <p role="alert" className="xd-subtle mb-4">Choose valid dates with the start on or before the end.</p>}

      <section className="xd-metrics" aria-label="Headline figures">
        <Stat label="Posts" value={fmt(h.posts)} note={h.reposts ? `plus ${fmt(h.reposts)} reposts, not counted below` : "own posts in this period"} />
        <Stat label="Impressions" value={fmt(h.impressions.value)} note={coverNote(h.impressions, h.posts)} />
        <Stat label="Engagements" value={fmt(h.engagements.value)} note={coverNote(h.engagements, h.posts) ?? "likes, reposts, replies, quotes, saves"} />
        <Stat label="Engagement rate" value={pct(h.rate.value)} note={coverNote(h.rate, h.posts)} />
        <Stat label="Likes" value={fmt(h.likes.value)} note={coverNote(h.likes, h.posts)} />
        <Stat label="Reposts" value={fmt(h.reposted.value)} note={coverNote(h.reposted, h.posts)} />
        <Stat label="Replies" value={fmt(h.replies.value)} note={coverNote(h.replies, h.posts)} />
        <Stat label="Quotes" value={fmt(h.quotes.value)} note={coverNote(h.quotes, h.posts)} />
        <Stat label="Saves" value={fmt(h.saves.value)} note={coverNote(h.saves, h.posts)} />
        <Stat label="Link clicks" value={fmt(h.linkClicks.value)} note={h.linkClicks.value === null ? "Only for posts under 30 days old" : `${fmt(h.linkClicks.covered)} of ${fmt(h.posts)} posts · under 30 days old`} />
        <Stat label="Profile clicks" value={fmt(h.profileClicks.value)} note={h.profileClicks.value === null ? "Only for posts under 30 days old" : `${fmt(h.profileClicks.covered)} of ${fmt(h.posts)} posts · under 30 days old`} />
        <Stat label="Video views" value={fmt(h.videoViews.value)} note={h.videoPosts ? coverNote(h.videoViews, h.videoPosts, "video posts") ?? `${fmt(h.videoPosts)} video posts` : "No video posts in this period"} />
      </section>

      {series.length > 1 && <section className="xd-section" aria-label="Trends"><div className="xd-section-head"><div><h2>Trends</h2><p className="xd-subtle">Lifetime metrics grouped by publication date · US Eastern time{metric === "followers" ? " · one saved audience figure per day" : ""}</p></div>
        <div className="xd-switch-row"><div className="xd-switch" role="group" aria-label="Group by">{(["day", "week", "month"] as const).map((u) => <Button key={u} variant="outline" size="sm" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u[0]!.toUpperCase() + u.slice(1)}</Button>)}</div>
          <div className="xd-switch" role="group" aria-label="Chart metric">{(["impressions", "engagements", "posts", ...(followers.length ? ["followers"] as const : [])] as const).map((m) => <Button key={m} variant="outline" size="sm" aria-pressed={metric === m} onClick={() => setMetric(m)}>{m[0]!.toUpperCase() + m.slice(1)}</Button>)}</div></div></div>
        <LineChart points={chart} label={metric[0]!.toUpperCase() + metric.slice(1)} /></section>}

      {best.length > 0 && <section className="xd-section" aria-label="Top posts"><div className="xd-section-head"><h2>Top posts</h2><span className="xd-subtle">Most engagements in this period</span></div>
        <div className="xd-post-grid">{best.map((p) => <article className="xd-post-card" key={p.id}><div className="xd-subtle">{when(p.createdAt)} · {KIND_LABEL[p.kind]}</div><p className="xd-clamp">{p.text}</p><footer><span>{fmt(p.impressions)} impressions</span><span>{fmt(engagementOf(p))} engagements</span></footer><Button variant="link" size="sm" className="mt-3 px-0" onClick={() => setDetail(p)}>View details<ArrowRight /></Button></article>)}</div></section>}

      {(works.types.length > 0 || works.hours.length > 0) && <section className="xd-section" aria-label="What works"><div className="xd-section-head"><div><h2>What works</h2><p className="xd-subtle">Average engagements per post · post counts beside each · US Eastern time</p></div></div>
        <div className="xd-works">
          {works.types.length > 0 && <div><h3>By post type</h3><GroupTable rows={works.types} label="Type" /></div>}
          {works.weekdays.length > 0 && <div><h3>By weekday</h3><Bars rows={works.weekdays} title="Average engagements by weekday" /></div>}
          {works.hours.length > 0 && <div className="xd-wide"><h3>By hour</h3><Bars rows={works.hours.filter((r) => r.posts)} title="Average engagements by hour" /></div>}
          {works.hashtags.length > 0 && <div><h3>Top hashtags</h3><GroupTable rows={works.hashtags} label="Hashtag" /></div>}
          {works.mentions.length > 0 && <div><h3>Top mentions</h3><GroupTable rows={works.mentions} label="Mention" /></div>}
          {works.links.length > 0 && <div><h3>Top links</h3><GroupTable rows={works.links} label="Site" /></div>}
        </div></section>}

      <section className="xd-section" aria-label="All posts"><div className="xd-section-head"><div><h2>All posts</h2><span className="xd-subtle">{fmt(posts.length)} matching of {fmt(all.length)} loaded</span></div>
        <div className="xd-switch">
          <KitSelect aria-label="Sort posts" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}><option value="recent">Newest first</option><option value="oldest">Oldest first</option><option value="engagement">Most engagements</option><option value="impressions">Most impressions</option><option value="rate">Top engagement rate</option><option value="likes">Most likes</option><option value="reposts">Most reposts</option><option value="replies">Most replies</option><option value="quotes">Most quotes</option><option value="saves">Most saves</option><option value="clicks">Most link clicks</option><option value="profile">Most profile clicks</option><option value="video">Most video views</option></KitSelect>
          <KitSelect aria-label="Posts shown per page" value={String(perPage)} onChange={(e) => { setPerPage(Number(e.target.value) as (typeof PAGE_SIZES)[number]); setPage(1); }}>{PAGE_SIZES.map((v) => <option key={v} value={v}>{`${v} per page`}</option>)}</KitSelect>
          <Button variant="outline" size="icon" aria-label="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}><List /></Button>
          <Button variant="outline" size="icon" aria-label="Card view" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid /></Button>
          <Button variant="outline" size="sm" disabled={!posts.length} onClick={() => download(postsCsv(posts))}><Download />Export CSV</Button>
        </div></div>
        {!posts.length ? <div className="xd-empty"><h3>No matching posts</h3><p className="xd-subtle">Try another period or clear your filters.</p><Button variant="outline" className="mt-4" onClick={() => update(INITIAL_FILTERS)}>Clear filters</Button></div>
          : view === "table" ? <div className="xd-table-scroll"><table className="xd-table"><thead><tr><th>Post</th>{["Impressions", "Engagements", "Likes", "Reposts", "Replies", "Saves", "Link clicks", "Video views"].map((t) => <th className="num" key={t}>{t}</th>)}</tr></thead>
            <tbody>{shown.map((p) => <tr key={p.id}><td className="xd-post-copy"><Button variant="ghost" onClick={() => setDetail(p)}>{p.text}</Button><small>{when(p.createdAt)} · {KIND_LABEL[p.kind]}</small></td>{(ownPost(p) ? [p.impressions, engagementOf(p), p.likes, p.reposts, p.replies, p.bookmarks, p.linkClicks, videoViews(p)] : [null, null, null, null, null, null, null, null]).map((v, i) => <td className="num" key={i}>{fmt(v)}</td>)}</tr>)}</tbody></table></div>
          : <div className="xd-post-grid">{shown.map((p) => <article className="xd-post-card" key={p.id}><div className="xd-subtle">{when(p.createdAt)} · {KIND_LABEL[p.kind]}</div><p className="xd-clamp">{p.text}</p><footer><span>{fmt(ownPost(p) ? p.impressions : null)} impressions</span><span>{fmt(ownPost(p) ? engagementOf(p) : null)} engagements</span></footer><Button variant="link" size="sm" className="mt-3 px-0" onClick={() => setDetail(p)}>View details<ArrowRight /></Button></article>)}</div>}
        {posts.length > 0 && <div className="xd-pagination"><span className="xd-subtle">{`${(current - 1) * perPage + 1}\u2013${Math.min(current * perPage, posts.length)} of ${fmt(posts.length)} posts`}</span><div className="xd-switch"><Button variant="outline" size="icon" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><ArrowLeft /></Button><span className="xd-subtle self-center px-2">Page {current} of {pages}</span><Button variant="outline" size="icon" aria-label="Next page" disabled={current >= pages} onClick={() => setPage(current + 1)}><ArrowRight /></Button></div></div>}
      </section>
      <p className="xd-subtle">Every figure comes from the X API for @CantonSignals. Post metrics are lifetime totals as last read; reposts are listed but never counted in engagement totals. Link and profile clicks exist only for posts under 30 days old. A dash means X did not return the figure.</p>
    </div>
    <Sheet open={!!detail} onOpenChange={(open) => { if (!open) setDetail(null); }}><SheetContent className="xd-detail w-full sm:max-w-xl">{detail && <><SheetHeader><SheetTitle>Post details</SheetTitle><SheetDescription>{when(detail.createdAt)} · {KIND_LABEL[detail.kind]}{detail.lang ? ` · ${detail.lang}` : ""}</SheetDescription></SheetHeader>
      <p className="xd-detail-text">{detail.text}</p>
      <div className="xd-detail-metrics">{([["Impressions", detail.impressions], ["Engagements", engagementOf(detail)], ["Likes", detail.likes], ["Reposts", detail.reposts], ["Replies", detail.replies], ["Quotes", detail.quotes], ["Saves", detail.bookmarks], ["Link clicks", detail.linkClicks], ["Profile clicks", detail.profileClicks], ["Video views", videoViews(detail)]] as const).map(([l, v]) => <Stat key={l} label={l} value={fmt(v)} />)}</div>
      {detail.media.some((m) => m.quartiles) && <p className="xd-subtle mt-4">Video playback (started · 25% · 50% · 75% · finished): {detail.media.filter((m) => m.quartiles).map((m) => m.quartiles!.map((q) => fmt(q)).join(" · ")).join(" / ")}</p>}
      {(detail.hashtags.length > 0 || detail.mentions.length > 0) && <p className="xd-subtle mt-4">{[...detail.hashtags.map((x) => "#" + x), ...detail.mentions.map((x) => "@" + x)].join(" ")}</p>}
      {detail.links.length > 0 && <ul className="xd-links">{detail.links.map((l) => <li key={l}><a href={l} target="_blank" rel="noreferrer">{l}</a></li>)}</ul>}
      <p className="xd-subtle mt-4">Metrics last read {when(detail.updatedAt)}{detail.privateAt ? ` · clicks read ${when(detail.privateAt)}` : ""}</p>
      <Button asChild variant="outline" className="mt-6"><a href={`https://x.com/CantonSignals/status/${detail.id}`} target="_blank" rel="noreferrer"><ExternalLink />Open on X</a></Button></>}</SheetContent></Sheet>
  </main></div>;
}
