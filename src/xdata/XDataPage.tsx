import { useState } from "react";
import type React from "react";
import { useQueryClient, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getXData, refreshXData } from "./x-data.functions";
import { dailyCounts, engagement, summarize, type XAccountData, type XPost } from "./x-data";

export const xDataQuery = queryOptions({ queryKey: ["x-data"], queryFn: () => getXData(), staleTime: 5 * 60_000 });

const fmt = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");
const metric = (n: number | null | undefined) => n == null ? "—" : fmt(n);
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }) + " EST";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-foreground">{value}</div>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

const panel = "rounded-2xl border border-border bg-transparent p-6";

function Hero({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 text-4xl font-bold tabular-nums tracking-tight text-foreground md:text-5xl">{value}</div>
    </div>
  );
}

function daily(posts: XPost[], days = 14) {
  const base = dailyCounts(posts, days);
  return base.map((d) => ({ ...d, impressions: posts.filter((p) => p.createdAt.slice(0, 10) === d.day).reduce((t, p) => t + p.impressions, 0) }));
}

function AreaChart({ posts }: { posts: XPost[] }) {
  const days = daily(posts);
  const useImp = days.some((d) => d.impressions > 0);
  const vals = days.map((d) => (useImp ? d.impressions : d.engagements));
  const max = Math.max(1, ...vals);
  const W = 1000, H = 220;
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - (v / max) * (H - 16)] as const);
  let line = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!, mx = (x0 + x1) / 2;
    line += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  const ticks = [1, 0.5, 0.25, 0];
  return (
    <div className="mt-8">
      <div className="mb-2 text-right text-xs font-medium text-muted-foreground">{useImp ? "Impressions" : "Engagements"} · last 14 days</div>
      <div className="flex gap-3">
        <div className="flex h-[220px] flex-col justify-between text-right text-xs tabular-nums text-muted-foreground">{ticks.map((t) => <span key={t}>{compact(max * t)}</span>)}</div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[220px] w-full" role="img" aria-label="Daily activity chart">
          <defs><linearGradient id="xd-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" /><stop offset="100%" stopColor="var(--primary)" stopOpacity="0" /></linearGradient></defs>
          {ticks.map((t) => <line key={t} x1="0" x2={W} y1={H - t * (H - 16)} y2={H - t * (H - 16)} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#xd-fill)" />
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <div className="mt-2 flex justify-between pl-10 text-xs text-muted-foreground">{days.filter((_, i) => i % 2 === 0).map((d) => <span key={d.day}>{new Date(d.day + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>)}</div>
    </div>
  );
}

const compact = (n: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(Math.round(n));

function Snapshot({ title, posts, extra }: { title: string; posts: XPost[]; extra?: React.ReactNode }) {
  const s = summarize(posts);
  return (
    <section className={`${panel} mt-6`}>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
        {extra}
        <Stat label="Engagements" value={fmt(s.engagements)} />
        <Stat label="Replies" value={fmt(s.replies)} />
        <Stat label="Likes" value={fmt(s.likes)} />
        <Stat label="Reposts" value={fmt(s.reposts)} />
        <Stat label="Bookmarks" value={fmt(s.bookmarks)} />
        <Stat label="Quotes" value={fmt(s.quotes)} />
        {s.profileClicks !== null && <Stat label="Profile clicks" value={metric(s.profileClicks)} />}
        {s.linkClicks !== null && <Stat label="Link clicks" value={metric(s.linkClicks)} />}
      </div>
    </section>
  );
}

function Overview({ title, subtitle, posts, href }: { title: string; subtitle: string; posts: XPost[]; href?: string }) {
  const s = summarize(posts);
  return (
    <section className={panel}>
      <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{title}</h2>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-medium text-foreground">{subtitle}</p>
        {href && <a href={href} target="_blank" rel="noreferrer" className="text-sm font-medium text-foreground hover:text-primary">Open on X ↗</a>}
      </div>
      <div className="mt-6 flex flex-wrap gap-x-16 gap-y-4">
        <Hero label="Impressions" value={fmt(s.impressions)} />
        <Hero label="Engagement rate" value={pct(s.rate)} />
      </div>
      <AreaChart posts={posts} />
    </section>
  );
}

function TopPosts({ a }: { a: XAccountData }) {
  const top = [...(a.posts ?? [])].sort((x, y) => engagement(y) - engagement(x)).slice(0, 5);
  return (
    <section className={`${panel} mt-6`}>
      <h3 className="text-lg font-semibold text-foreground">Top posts by engagement</h3>
      <ul className="mt-3 divide-y divide-border">
        {top.map((p) => (
          <li key={p.id} className="py-4">
            <a href={`https://x.com/${a.handle}/status/${p.id}`} target="_blank" rel="noreferrer" className="line-clamp-2 text-foreground hover:text-primary">{p.text}</a>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <span>{when(p.createdAt)}</span><span>{fmt(p.impressions)} views</span><span>{fmt(p.likes)} likes</span>
              <span>{fmt(p.reposts)} reposts</span><span>{fmt(p.replies)} replies</span><span>{fmt(p.bookmarks)} saves</span>
            </div>
          </li>
        ))}
        {!top.length && <li className="py-3 text-sm text-muted-foreground">No recent posts.</li>}
      </ul>
    </section>
  );
}

function AccountView({ a }: { a: XAccountData }) {
  if (a.error) return <section className={panel}><p className="text-muted-foreground">X data is unavailable for @{a.handle} right now: {a.error}</p></section>;
  const posts = a.posts ?? [];
  return (
    <>
      {a.staleReason && <p className="mb-3 text-xs text-muted-foreground">Showing the last successful read; the latest refresh failed.</p>}
      <Overview title={a.name ?? `@${a.handle}`} subtitle={`Engagement over the latest ${posts.length} posts`} posts={posts} href={`https://x.com/${a.handle}`} />
      <Snapshot title="Audience & engagement snapshot" posts={posts} extra={<><Stat label="Followers" value={fmt(a.followers)} /><Stat label="Following" value={fmt(a.following)} /><Stat label="Total posts" value={fmt(a.postCount)} /><Stat label="Listed" value={fmt(a.listed)} /></>} />
      <TopPosts a={a} />
    </>
  );
}

function AccountTab({ active, onClick, avatar, name, handle }: { active: boolean; onClick: () => void; avatar?: string | undefined; name: string; handle?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={`flex w-full items-center gap-3 rounded-full px-4 py-3 text-left transition-colors ${active ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
      {avatar ? <img src={avatar} alt="" className="h-9 w-9 shrink-0 rounded-lg" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-sm font-bold text-foreground">X</span>}
      <span className="min-w-0"><span className="block truncate font-semibold">{name}</span>{handle && <span className="block truncate text-xs text-muted-foreground">{handle}</span>}</span>
    </button>
  );
}

export function XDataPage() {
  const { data } = useSuspenseQuery(xDataQuery);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string>("all");
  const all = data.accounts.flatMap((a) => a.posts ?? []);
  const cur = data.accounts.find((a) => a.handle === sel);
  return (
    <div className="site intel-app-shell"><main>
      <section className="site-page-head">
        <div className="site-eyebrow">Canton Signals · X Analytics · Live from the X API</div>
        <h1 className="site-h1 text-left" style={{ fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.02 }}>X Data.<br />Our Reach. Live.</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-muted-foreground">Audience and post performance for our X accounts. Updated {when(data.generatedAt)}.</p>
          <button disabled={busy} onClick={async () => { setBusy(true); try { qc.setQueryData(xDataQuery.queryKey, await refreshXData()); } finally { setBusy(false); } }}
            className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-primary hover:text-primary disabled:opacity-50">{busy ? "Refreshing…" : "Refresh"}</button>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1240px] gap-6 px-6 pb-12 lg:grid-cols-[260px_1fr]">
        <nav aria-label="X accounts" className="flex flex-col gap-1 lg:sticky lg:top-24 lg:self-start">
          <AccountTab active={sel === "all"} onClick={() => setSel("all")} name="All accounts" handle={`${data.accounts.length} accounts`} />
          {data.accounts.map((a) => <AccountTab key={a.handle} active={sel === a.handle} onClick={() => setSel(a.handle)} avatar={a.avatar} name={a.name ?? a.handle} handle={`@${a.handle}`} />)}
        </nav>
        <div className="min-w-0">
          {cur ? <AccountView a={cur} /> : (
            <>
              <Overview title="All X accounts" subtitle={`Combined engagement over the latest ${all.length} posts`} posts={all} />
              <Snapshot title="Combined audience & engagement" posts={all} extra={<><Stat label="Followers" value={fmt(data.accounts.reduce((t, a) => t + (a.followers ?? 0), 0))} /><Stat label="Following" value={fmt(data.accounts.reduce((t, a) => t + (a.following ?? 0), 0))} /><Stat label="Total posts" value={fmt(data.accounts.reduce((t, a) => t + (a.postCount ?? 0), 0))} /><Stat label="Recent posts" value={fmt(all.length)} /></>} />
            </>
          )}
        </div>
      </div>
    </main></div>
  );
}
