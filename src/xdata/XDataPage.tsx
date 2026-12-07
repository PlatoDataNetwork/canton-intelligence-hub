import { useState } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getXData, refreshXData } from "./x-data.functions";
import { dailyCounts, engagement, reportedProfileVisits, summarize, type XAccountData, type XPost } from "./x-data";

export const xDataQuery = queryOptions({ queryKey: ["x-data"], queryFn: () => getXData(), staleTime: 5 * 60_000 });

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");
const metric = (n: number | null | undefined) => n == null ? "—" : fmt(n);
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</div>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function PerformanceGrid({ posts }: { posts: XPost[] }) {
  const s = summarize(posts);
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
      <Stat label="Impressions" value={fmt(s.impressions)} />
      <Stat label="Engagement rate" value={pct(s.rate)} />
      <Stat label="Engagements" value={fmt(s.engagements)} />
      <Stat label="Replies" value={fmt(s.replies)} />
      <Stat label="Likes" value={fmt(s.likes)} />
      <Stat label="Reposts" value={fmt(s.reposts)} />
      <Stat label="Bookmarks" value={fmt(s.bookmarks)} />
      <Stat label="Quotes" value={fmt(s.quotes)} />
      <Stat label="Profile clicks" value={metric(s.profileClicks)} />
      <Stat label="Link clicks" value={metric(s.linkClicks)} />
    </div>
  );
}

function PostChart({ posts }: { posts: XPost[] }) {
  const days = dailyCounts(posts);
  const max = Math.max(1, ...days.flatMap((d) => [d.posts, d.replies]));
  return (
    <section className="mt-6 rounded-xl border border-border bg-card/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-foreground">Posts and replies per day</h3>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-primary" />Posts</span>
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-muted-foreground/40" />Replies</span>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">Last 14 days, UTC</p>
      <div className="mt-4 flex h-32 items-end gap-1" role="img" aria-label="Posts and replies per day for the last 14 days">
        {days.map((d) => (
          <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-2" title={`${d.day}: ${d.posts} posts, ${d.replies} replies, ${d.engagements} engagements`}>
            <div className="flex h-24 w-full items-end justify-center gap-0.5">
              <div className="w-1/2 rounded-sm bg-primary" style={{ height: `${(d.posts / max) * 96}px`, minHeight: d.posts ? 2 : 0 }} />
              <div className="w-1/2 rounded-sm bg-muted-foreground/40" style={{ height: `${(d.replies / max) * 96}px`, minHeight: d.replies ? 2 : 0 }} />
            </div>
            <span className="text-[10px] text-muted-foreground">{Number(d.day.slice(8))}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Account({ a }: { a: XAccountData }) {
  const posts = a.posts ?? [];
  const visits = reportedProfileVisits(a.handle);
  const s = summarize(posts);
  const top = [...posts].sort((x, y) => engagement(y) - engagement(x)).slice(0, 5);
  return (
    <section className="rounded-xl border border-border bg-card/40 p-5">
      <header className="flex items-center gap-3">
        {a.avatar && <img src={a.avatar} alt="" className="h-12 w-12 rounded-full" />}
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">{a.name ?? `@${a.handle}`}</h2>
          <a href={`https://x.com/${a.handle}`} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">@{a.handle}</a>
        </div>
      </header>
      <div className="mt-4">
        <Stat label="Profile visits" value={metric(visits?.value)} note={visits
          ? `${visits.periodDays} days · ${visits.source} · Reported Dec 7, 2026 · Not live`
          : "Account-level visits not supplied by the current X data read"} />
      </div>
      {a.error ? (
        <p className="mt-4 text-sm text-muted-foreground">X data is unavailable for this account right now: {a.error}</p>
      ) : (
        <>
          {a.staleReason && <p className="mt-3 text-xs text-muted-foreground">Showing the last successful read; the latest refresh failed.</p>}
          <h3 className="mt-5 text-sm font-medium text-muted-foreground">Audience</h3>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Followers" value={fmt(a.followers)} />
            <Stat label="Following" value={fmt(a.following)} />
            <Stat label="Total posts" value={fmt(a.postCount)} />
            <Stat label="Listed" value={fmt(a.listed)} />
          </div>
          <div className="mt-6 flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">Recent post performance</h3>
            <span className="text-xs text-muted-foreground">Latest {s.posts} posts</span>
          </div>
          <div className="mt-2"><PerformanceGrid posts={posts} /></div>
          <PostChart posts={posts} />
          <h3 className="mt-6 text-sm font-medium text-muted-foreground">Top posts by engagement</h3>
          <ul className="mt-2 divide-y divide-border">
            {top.map((p) => (
              <li key={p.id} className="py-3">
                <a href={`https://x.com/${a.handle}/status/${p.id}`} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm text-foreground hover:text-primary">{p.text.replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&")}</a>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                  <span>{when(p.createdAt)}</span><span>{fmt(p.impressions)} views</span><span>{fmt(p.likes)} likes</span>
                  <span>{fmt(p.reposts)} reposts</span><span>{fmt(p.replies)} replies</span><span>{fmt(p.quotes)} quotes</span><span>{fmt(p.bookmarks)} saves</span>
                  {typeof p.profileClicks === "number" && <span>{fmt(p.profileClicks)} profile clicks</span>}
                  {typeof p.linkClicks === "number" && <span>{fmt(p.linkClicks)} link clicks</span>}
                </div>
              </li>
            ))}
            {!top.length && <li className="py-3 text-sm text-muted-foreground">No recent posts.</li>}
          </ul>
        </>
      )}
    </section>
  );
}

export function XDataPage() {
  const { data } = useSuspenseQuery(xDataQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const all = data.accounts.flatMap((a) => a.posts ?? []);
  return (
    <main className="py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">X Data</h1>
          <p className="text-sm text-muted-foreground">Audience and post performance for @infinitimarkets and @CantonSignals. Updated {when(data.generatedAt)}.</p>
        </div>
        <button
          disabled={busy}
          onClick={async () => { setBusy(true); try { qc.setQueryData(xDataQuery.queryKey, await refreshXData()); } finally { setBusy(false); } }}
          className="rounded-md border border-border px-3 py-1.5 text-sm text-foreground hover:bg-accent disabled:opacity-50"
        >{busy ? "Refreshing…" : "Refresh"}</button>
      </div>
      <section className="mt-5">
        <h2 className="text-sm font-medium text-muted-foreground">Combined audience</h2>
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Followers" value={fmt(data.accounts.reduce((s, a) => s + (a.followers ?? 0), 0))} />
          <Stat label="Following" value={fmt(data.accounts.reduce((s, a) => s + (a.following ?? 0), 0))} />
          <Stat label="Total posts" value={fmt(data.accounts.reduce((s, a) => s + (a.postCount ?? 0), 0))} />
          <Stat label="Recent posts" value={fmt(all.length)} />
        </div>
      </section>
      <section className="mt-6">
        <h2 className="text-sm font-medium text-muted-foreground">Recent performance across both accounts</h2>
        <div className="mt-2"><PerformanceGrid posts={all} /></div>
      </section>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {data.accounts.map((a) => <Account key={a.handle} a={a} />)}
      </div>
    </main>
  );
}
