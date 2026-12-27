import { useState, type ReactNode } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getXData, refreshXData } from "./x-data.functions";
import { engagement, summarize, totalAccountPosts } from "./x-data";
import { filterPosts, type AccountPost, type PostFilters } from "./x-filters";
import { PageHeader } from "@/components/site/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KitSelect } from "@/components/ui/kit-select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { RefreshCw, Download, ArrowLeft, ArrowRight, ExternalLink, List, LayoutGrid, X } from "lucide-react";
import "./x-data.css";

export const xDataQuery = queryOptions({ queryKey: ["x-data"], queryFn: () => getXData(), staleTime: 5 * 60_000 });
const fmt = (n: number | null | undefined) => n == null ? "—" : n.toLocaleString("en-US");
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";
const initial: PostFilters = { account: "all", query: "", days: "all", start: "", end: "", kind: "all", sort: "recent" };
/* The post list shows every matching post by default; paging is there for a filter that returns
   far more than X currently returns in a snapshot. */
const PAGE_SIZES = [25, 50, 100, "all"] as const;
type PageSize = (typeof PAGE_SIZES)[number];
function Stat({ label, value, note }: { label: string; value: string; note?: string | undefined }) {
  return <div className="xd-stat"><small>{label}</small><b>{value}</b>{note && <p>{note}</p>}</div>;
}
function exportPosts(posts: AccountPost[]) {
  const keys = ["handle", "id", "createdAt", "text", "impressions", "likes", "reposts", "replies", "quotes", "bookmarks", "profileClicks", "linkClicks"] as const;
  const quote = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [keys.join(","), ...posts.map((p) => keys.map((k) => quote(p[k])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "canton-x-filtered-posts.csv"; a.click(); URL.revokeObjectURL(url);
}
function ActivityChart({ posts, metric }: { posts: AccountPost[]; metric: "impressions" | "engagements" | "posts" }) {
  const groups = new Map<string, number>();
  for (const p of posts) { const day = p.createdAt.slice(0, 10); groups.set(day, (groups.get(day) ?? 0) + (metric === "engagements" ? engagement(p) : metric === "posts" ? 1 : p.impressions)); }
  const days = [...groups].sort(([a], [b]) => a.localeCompare(b));
  const max = Math.max(1, ...days.map(([, v]) => v));
  const points = days.map(([day, value], i) => ({ day, value, x: 42 + i * 916 / Math.max(1, days.length - 1), y: 180 - value * 152 / max }));
  if (!points.length) return <p className="xd-empty xd-subtle">No posts match this date range.</p>;
  return <svg className="xd-chart" viewBox="0 0 1000 220" role="img" aria-label={`Daily ${metric} for filtered posts`}>
    {[0, .5, 1].map((v) => <g key={v}><line x1="42" x2="958" y1={180 - v * 152} y2={180 - v * 152} /><text x="4" y={184 - v * 152}>{fmt(Math.round(max * v))}</text></g>)}
    <path d={points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ")} />
    {points.map((p) => <circle key={p.day} cx={p.x} cy={p.y} r="3"><title>{`${p.day}: ${fmt(p.value)} ${metric}`}</title></circle>)}
    <text x="42" y="212">{days[0]?.[0]}</text><text x="958" y="212" textAnchor="end">{days.at(-1)?.[0]}</text>
  </svg>;
}
export function XDataPage({ tabs }: { tabs?: ReactNode } = {}) {
  const { data } = useSuspenseQuery(xDataQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<PostFilters>(initial);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<PageSize>("all");
  const [view, setView] = useState("table");
  const [chartMetric, setChartMetric] = useState<"impressions" | "engagements" | "posts">("impressions");
  const [detail, setDetail] = useState<AccountPost | null>(null);
  const update = (patch: Partial<PostFilters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const posts = filterPosts(data.accounts, filters, data.generatedAt);
  const s = summarize(posts);
  const totalPosts = totalAccountPosts(data.accounts, filters.account);
  const selectedAccounts = data.accounts.filter((a) => filters.account === "all" || a.handle === filters.account);
  const totalPostsNote = totalPosts === null ? "Account total unavailable from X" : selectedAccounts.some((a) => a.staleReason) ? "X account total · last successful snapshot" : "X account total · all time";
  const size = perPage === "all" ? Math.max(1, posts.length) : perPage;
  const pages = Math.max(1, Math.ceil(posts.length / size));
  const currentPage = Math.min(page, pages);
  const shown = perPage === "all" ? posts : posts.slice((currentPage - 1) * size, currentPage * size);
  const loaded = data.accounts.reduce((sum, a) => sum + (a.posts?.length ?? 0), 0);
  const invalidRange = filters.days === "custom" && (!filters.start || !filters.end || filters.start > filters.end);
  return <div className="site intel-app-shell"><main>
    <PageHeader className="xd-head" eyebrow="Canton Signals · Social intelligence" primary="X Data." secondary="Audience. Activity. Impact.">
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="site-page-lede !mt-0">Snapshot {when(data.generatedAt)} · {loaded} recent posts · {data.accounts.length} accounts</p>
      </div>
      <button type="button" className="page-pin-btn xd-refresh-button" disabled={busy} onClick={async () => { setBusy(true); setError(null); try { qc.setQueryData(xDataQuery.queryKey, await refreshXData()); } catch { setError("Refresh failed. The previous snapshot is still available."); } finally { setBusy(false); } }}><RefreshCw className={busy ? "animate-spin" : ""} />{busy ? "Refreshing…" : "Refresh data"}</button>
    </PageHeader>
    {tabs}
    <div className="xd-workspace">
      {error && <p role="alert" className="xd-subtle mb-4">{error}</p>}
      <nav className="xd-accounts" aria-label="X accounts">
        <article className="xd-account" data-active={filters.account === "all"}><Button variant="ghost" aria-pressed={filters.account === "all"} onClick={() => update({ account: "all" })}><X /><span className="xd-account-name"><strong>All accounts</strong><small>Combined post performance</small></span></Button><div className="xd-audience"><span><b>{loaded}</b> loaded posts</span><span><b>{data.accounts.length}</b> accounts</span></div></article>
        {data.accounts.map((a) => <article key={a.handle} className="xd-account" data-active={filters.account === a.handle}>
          <Button variant="ghost" aria-pressed={filters.account === a.handle} aria-label={`Filter @${a.handle}`} onClick={() => update({ account: a.handle })}>{a.avatar ? <img className="xd-avatar" src={a.avatar} alt="" /> : <X />}<span className="xd-account-name"><strong>{a.name ?? a.handle}</strong><small>@{a.handle}</small></span></Button>
          <div className="xd-audience"><span><b>{fmt(a.followers)}</b> followers</span><span><b>{fmt(a.postCount)}</b> total posts</span></div>
          {(a.error || a.staleReason) && <p className="xd-subtle mt-2">{a.error ? "Account data unavailable" : "Last successful snapshot"}</p>}
        </article>)}
      </nav>
      <div className="xd-filters" aria-label="Post filters">
        <div className="xd-search"><Input type="search" aria-label="Search posts" placeholder="Search headlines, hashtags or accounts" value={filters.query} onChange={(e) => update({ query: e.target.value })} /></div>
        <KitSelect aria-label="Post date range" value={filters.days} onChange={(e) => update({ days: e.target.value, start: filters.start || data.generatedAt.slice(0, 10), end: filters.end || data.generatedAt.slice(0, 10) })}><option value="all">All loaded posts</option><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="30">Last 30 days</option><option value="custom">Custom dates</option></KitSelect>
        <KitSelect aria-label="Post type" value={filters.kind} onChange={(e) => update({ kind: e.target.value })}><option value="all">Posts & replies</option><option value="posts">Original posts</option><option value="replies">Replies only</option></KitSelect>
        <KitSelect aria-label="Sort posts" value={filters.sort} onChange={(e) => update({ sort: e.target.value })}><option value="recent">Newest first</option><option value="engagement">Most engagements</option><option value="impressions">Most impressions</option><option value="likes">Most likes</option><option value="reposts">Most reposts</option><option value="replies">Most replies</option><option value="saves">Most saves</option><option value="clicks">Most link clicks</option><option value="rate">Top engagement rate</option></KitSelect>
        <Button variant="ghost" size="sm" onClick={() => update(initial)}>Reset</Button>
        {filters.days === "custom" && <><label>From<Input type="date" aria-label="Post start date" value={filters.start} onChange={(e) => update({ start: e.target.value })} /></label><label>To<Input type="date" aria-label="Post end date" value={filters.end} onChange={(e) => update({ end: e.target.value })} /></label></>}
      </div>
      {invalidRange && <p role="alert" className="xd-subtle mb-4">Choose valid dates with the start on or before the end.</p>}
      <div className="xd-metrics"><Stat label="Total posts" value={fmt(totalPosts)} note={totalPostsNote} /><Stat label="Impressions" value={fmt(s.impressions)} /><Stat label="Engagements" value={fmt(s.engagements)} /><Stat label="Engagement rate" value={s.impressions ? pct(s.rate) : "—"} /><Stat label="Link clicks" value={fmt(s.linkClicks)} note={s.linkClicks === null ? "Not returned by X" : undefined} /><Stat label="Profile clicks" value={fmt(s.profileClicks)} note={s.profileClicks === null ? "Not returned by X" : undefined} /></div>
      <section className="xd-section" aria-label="Activity trend"><div className="xd-section-head"><div><h2>Activity trend</h2><p className="xd-subtle">Lifetime metrics grouped by post publication date · UTC · loaded posts only</p></div><div className="xd-switch" role="group" aria-label="Chart metric">{(["impressions", "engagements", "posts"] as const).map((m) => <Button variant="outline" size="sm" key={m} aria-pressed={chartMetric === m} onClick={() => setChartMetric(m)}>{m[0]?.toUpperCase()}{m.slice(1)}</Button>)}</div></div><ActivityChart posts={posts} metric={chartMetric} /></section>
      <section className="xd-section" aria-label="Account comparison"><div className="xd-section-head"><h2>Account comparison</h2><span className="xd-subtle">Current audience · filtered post metrics</span></div><div className="xd-table-scroll"><table className="xd-table"><thead><tr><th>Account</th><th className="num">Followers</th><th className="num">Posts</th><th className="num">Impressions</th><th className="num">Engagements</th><th className="num">Eng. rate</th></tr></thead><tbody>{data.accounts.filter((a) => filters.account === "all" || filters.account === a.handle).map((a) => { const summary = summarize(posts.filter((p) => p.handle === a.handle)); return <tr key={a.handle}><td><Button variant="link" size="sm" onClick={() => update({ account: a.handle })}>@{a.handle}</Button></td><td className="num">{fmt(a.followers)}</td><td className="num">{summary.posts}</td><td className="num">{fmt(summary.impressions)}</td><td className="num">{fmt(summary.engagements)}</td><td className="num">{summary.impressions ? pct(summary.rate) : "—"}</td></tr>; })}</tbody></table></div></section>
      <section className="xd-section" aria-label="Post performance"><div className="xd-section-head"><div><h2>Post performance</h2><span className="xd-subtle">{posts.length} matching posts of {loaded} loaded</span><div className="xd-switch mt-2" role="group" aria-label="Rank posts by">{([["recent","Newest"],["engagement","Most engaged"],["impressions","Most viewed"],["likes","Most liked"],["reposts","Most reposted"],["replies","Most replies"],["saves","Most saved"],["clicks","Most clicked"],["rate","Top engagement rate"]] as const).map(([v,l]) => <Button key={v} size="sm" variant="outline" aria-pressed={filters.sort === v} onClick={() => update({ sort: v })}>{l}</Button>)}</div></div><div className="xd-switch"><KitSelect aria-label="Posts shown per page" value={String(perPage)} onChange={(e) => { setPerPage(e.target.value === "all" ? "all" : Number(e.target.value) as PageSize); setPage(1); }}>{PAGE_SIZES.map((v) => <option key={String(v)} value={String(v)}>{v === "all" ? "Show all posts" : `Show ${v} per page`}</option>)}</KitSelect><Button variant="outline" size="icon" title="Table view" aria-label="Table view" aria-pressed={view === "table"} onClick={() => setView("table")}><List /></Button><Button variant="outline" size="icon" title="Card view" aria-label="Card view" aria-pressed={view === "cards"} onClick={() => setView("cards")}><LayoutGrid /></Button><Button variant="outline" size="sm" disabled={!posts.length} onClick={() => exportPosts(posts)}><Download />Export CSV</Button></div></div>
        {!posts.length ? <div className="xd-empty"><h3>No matching posts</h3><p className="xd-subtle">Try another date range or clear your filters.</p><Button variant="outline" className="mt-4" onClick={() => update(initial)}>Clear filters</Button></div> : view === "table" ? <div className="xd-table-scroll"><table className="xd-table"><thead><tr><th>Post</th>{["Views", "Engagements", "Likes", "Reposts", "Replies", "Saves", "Link clicks"].map((t) => <th className="num" key={t}>{t}</th>)}</tr></thead><tbody>{shown.map((p) => <tr key={`${p.handle}-${p.id}`}><td className="xd-post-copy"><Button variant="ghost" onClick={() => setDetail(p)}>{p.text}</Button><small>@{p.handle} · {when(p.createdAt)} · {p.reply ? "Reply" : "Post"}</small></td>{[p.impressions, engagement(p), p.likes, p.reposts, p.replies, p.bookmarks, p.linkClicks].map((v, i) => <td className="num" key={i}>{fmt(v)}</td>)}</tr>)}</tbody></table></div> : <div className="xd-post-grid">{shown.map((p) => <article className="xd-post-card" key={`${p.handle}-${p.id}`}><div className="xd-subtle">@{p.handle} · {when(p.createdAt)}</div><p>{p.text}</p><footer><span>{fmt(p.impressions)} views</span><span>{engagement(p)} engagements</span></footer><Button variant="link" size="sm" className="mt-3" onClick={() => setDetail(p)}>View details<ArrowRight /></Button></article>)}</div>}
        <div className="xd-pagination"><span className="xd-subtle">{perPage === "all" ? `All ${posts.length} matching post${posts.length === 1 ? "" : "s"}` : `${posts.length ? (currentPage - 1) * size + 1 : 0}\u2013${Math.min(currentPage * size, posts.length)} of ${posts.length} posts`}</span>{perPage !== "all" && <div className="xd-switch"><Button variant="outline" size="icon" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ArrowLeft /></Button><span className="xd-subtle self-center px-2">Page {currentPage} of {pages}</span><Button variant="outline" size="icon" aria-label="Next page" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}><ArrowRight /></Button></div>}</div>
      </section>
      <p className="xd-subtle">X returns a recent-post sample, not a complete account history. Filters do not request older posts. Impressions and engagements are cumulative at the snapshot time; audience totals are not unique people across accounts.</p>
    </div>
    <Sheet open={!!detail} onOpenChange={(open) => { if (!open) setDetail(null); }}><SheetContent className="xd-detail w-full sm:max-w-xl">{detail && <><SheetHeader><SheetTitle>Post details</SheetTitle><SheetDescription>@{detail.handle} · {when(detail.createdAt)}</SheetDescription></SheetHeader><p className="xd-detail-text">{detail.text}</p><div className="xd-detail-metrics">{[["Impressions", detail.impressions], ["Engagements", engagement(detail)], ["Likes", detail.likes], ["Reposts", detail.reposts], ["Replies", detail.replies], ["Quotes", detail.quotes], ["Bookmarks", detail.bookmarks], ["Link clicks", detail.linkClicks], ["Profile clicks", detail.profileClicks]].map(([label, value]) => <Stat key={String(label)} label={String(label)} value={fmt(typeof value === "number" ? value : null)} />)}</div><Button asChild variant="outline" className="mt-6"><a href={`https://x.com/${detail.handle}/status/${detail.id}`} target="_blank" rel="noreferrer"><ExternalLink />Open original post</a></Button></>}</SheetContent></Sheet>
  </main></div>;
}
