import { useState } from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getXData, refreshXData } from "./x-data.functions";
import { dailyCounts, engagement, summarize, type XAccountData } from "./x-data";

export const xDataQuery = queryOptions({ queryKey: ["x-data"], queryFn: () => getXData(), staleTime: 5 * 60_000 });

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</div>
    </div>
  );
}

function Account({ a }: { a: XAccountData }) {
  const posts = a.posts ?? [];
  const s = summarize(posts);
  const days = dailyCounts(posts);
  const max = Math.max(1, ...days.map((d) => d.posts));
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
      {a.error ? (
        <p className="mt-4 text-sm text-muted-foreground">X data is unavailable for this account right now: {a.error}</p>
      ) : (
        <>
          {a.staleReason && <p className="mt-3 text-xs text-muted-foreground">Showing the last successful read; the latest refresh failed.</p>}
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Followers" value={fmt(a.followers)} />
            <Stat label="Following" value={fmt(a.following)} />
            <Stat label="Total posts" value={fmt(a.postCount)} />
            <Stat label="Listed" value={fmt(a.listed)} />
          </div>
          <h3 className="mt-6 text-sm font-medium text-muted-foreground">Last {s.posts} posts</h3>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Impressions" value={fmt(s.impressions)} />
            <Stat label="Engagements" value={fmt(s.engagements)} />
            <Stat label="Engagement rate" value={pct(s.rate)} />
          </div>
          <h3 className="mt-6 text-sm font-medium text-muted-foreground">Posts per day (14 days, UTC)</h3>
          <div className="mt-2 flex h-28 items-end gap-1" role="img" aria-label="Posts per day">
            {days.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1" title={`${d.day}: ${d.posts} posts, ${d.engagements} engagements`}>
                <div className="w-full rounded-sm bg-primary" style={{ height: `${(d.posts / max) * 96}px`, minHeight: d.posts ? 2 : 0 }} />
                <span className="text-[10px] text-muted-foreground">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
          <h3 className="mt-6 text-sm font-medium text-muted-foreground">Top posts by engagement</h3>
          <ul className="mt-2 divide-y divide-border">
            {top.map((p) => (
              <li key={p.id} className="py-3">
                <a href={`https://x.com/${a.handle}/status/${p.id}`} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm text-foreground hover:text-primary">{p.text.replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&")}</a>
                <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground tabular-nums">
                  <span>{when(p.createdAt)}</span><span>{fmt(p.impressions)} views</span><span>{fmt(p.likes)} likes</span>
                  <span>{fmt(p.reposts)} reposts</span><span>{fmt(p.replies)} replies</span><span>{fmt(p.bookmarks)} saves</span>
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
  const total = summarize(all);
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
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Combined followers" value={fmt(data.accounts.reduce((s, a) => s + (a.followers ?? 0), 0))} />
        <Stat label="Recent impressions" value={fmt(total.impressions)} />
        <Stat label="Recent engagements" value={fmt(total.engagements)} />
        <Stat label="Engagement rate" value={pct(total.rate)} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {data.accounts.map((a) => <Account key={a.handle} a={a} />)}
      </div>
    </main>
  );
}
