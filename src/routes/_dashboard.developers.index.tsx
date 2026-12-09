import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { developersQuery, isActive, LANG_COLORS } from "@/developers/data";
import { DevAvatar } from "@/developers/Avatar";
import "@/developers/developers.css";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { GithubRefresh } from "@/components/dashboard/GithubRefresh";
import { PageHeader } from "@/components/site/PageHeader";

const T = "Canton Developers — every contributor across Canton GitHub — CantonSignals";
const D = "Directory of developers committing to Canton Network repositories on GitHub, ranked by commits, recent activity and repositories.";
export const Route = createFileRoute("/_dashboard/developers/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(developersQuery),
  component: DevelopersPage,
  errorComponent: ({ error }) => <div className="dv"><h1>Developers</h1><p>{error instanceof Error ? error.message : "Could not load developers."}</p></div>,
});

const SORTS = { commits: "Most commits", c365: "Most commits (last year)", repos: "Most repositories", recent: "Most recent", tenure: "Longest active" } as const;

function DevelopersPage() {
  const { data, refetch } = useSuspenseQuery(developersQuery);
  const [q, setQ] = useState(""); const [sort, setSort] = useState<keyof typeof SORTS>("commits");
  const [org, setOrg] = useState(""); const [lang, setLang] = useState(""); const [active, setActive] = useState(false); const [limit, setLimit] = useState(60);
  const repoOf = (n: string) => data.repos[n];
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = data.developers.map((d, i) => ({ d, rank: i + 1 })).filter(({ d }) =>
      (!needle || d.name.toLowerCase().includes(needle) || d.aka.some((a) => a.toLowerCase().includes(needle)) || d.repos.some((r) => r[0].toLowerCase().includes(needle))) &&
      (!org || d.repos.some((r) => repoOf(r[0])?.o === org)) && (!lang || d.repos.some((r) => repoOf(r[0])?.l === lang)) && (!active || isActive(d, data.dailyEnd)));
    const key = { commits: (x: typeof list[0]) => x.d.commits, c365: (x: typeof list[0]) => x.d.c365, repos: (x: typeof list[0]) => x.d.repos.length, recent: (x: typeof list[0]) => Date.parse(x.d.last), tenure: (x: typeof list[0]) => x.d.months }[sort];
    return list.sort((a, b) => key(b) - key(a) || a.rank - b.rank);
  }, [data, q, sort, org, lang, active]);
  const orgs = useMemo(() => { const m = new Map<string, number>(); data.developers.forEach((d) => new Set(d.repos.map((r) => repoOf(r[0])?.o)).forEach((o) => o && m.set(o, (m.get(o) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]); }, [data]);
  const langs = useMemo(() => { const m = new Map<string, number>(); Object.values(data.repos).forEach((r) => r.l && m.set(r.l, (m.get(r.l) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); }, [data]);
  const activeCount = useMemo(() => data.developers.filter((d) => isActive(d, data.dailyEnd)).length, [data]);
  const totalCommits = useMemo(() => data.developers.reduce((s, d) => s + d.commits, 0), [data]);

  return <div className="dv">
    <PageHeader as="header" className="page-head-inset dv-head" eyebrow={`Canton GitHub · ${Object.keys(data.repos).length} repositories analysed`} primary="Canton Developers." secondary="One profile per person." lede="Every developer identified in the commit history of the Canton repositories we track, merged across repositories into one profile.">
      <GithubRefresh refresh={async () => { const result = await refetch(); if (result.error || !result.data?.pulled) throw new Error("Refresh unavailable"); }} />
    </PageHeader>
    <section className="dv-kpis">
      <div><span>Developers</span><b>{data.developers.length.toLocaleString()}</b></div>
      <div><span>Active last 90 days</span><b>{activeCount.toLocaleString()}</b></div>
      <div><span>Commits attributed</span><b>{totalCommits.toLocaleString()}</b></div>
      <div><span>Organisations</span><b>{orgs.length}</b></div>
    </section>
    <div className="dv-tools">
      <Input type="search" placeholder="Search developer or repository…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} aria-label="Search developers" />
      <KitSelect value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</KitSelect>
      <KitSelect value={org} onChange={(e) => setOrg(e.target.value)} aria-label="Organisation"><option value="">All organisations</option>{orgs.map(([o, n]) => <option key={o} value={o}>{o} ({n})</option>)}</KitSelect>
      <KitSelect value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language"><option value="">All languages</option>{langs.map(([l]) => <option key={l} value={l}>{l}</option>)}</KitSelect>
      <label className="dv-check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active only</label>
      <span className="dv-count">{rows.length.toLocaleString()} developers</span>
    </div>
    <div className="dv-grid">{rows.slice(0, limit).map(({ d, rank }) => {
      const top = repoOf(d.repos[0]![0]);
      return <Link key={d.id} to="/developers/$devId" params={{ devId: d.id }} className="dv-card">
        <span className="dv-rank">#{rank}</span>
        <DevAvatar name={d.name} size={52} />
        <div className="dv-cardbody"><b>{d.name}</b><small>{isActive(d, data.dailyEnd) ? <><i className="dv-on" />Active</> : `Last commit ${d.last}`}</small>
          <p>{top ? <><span className="dv-lang" style={{ background: LANG_COLORS[top.l] || "var(--ink3)" }} />{top.n}</> : null}{d.repos.length > 1 ? ` +${d.repos.length - 1} more` : ""}</p>
          <div className="dv-stats"><span><b>{d.commits.toLocaleString()}</b> commits</span><span><b>{d.repos.length}</b> repos</span><span><b>{d.months}</b> mo</span></div></div>
      </Link>;
    })}</div>
    {rows.length > limit && <button className="dv-more" onClick={() => setLimit(limit + 60)}>Show more ({(rows.length - limit).toLocaleString()} left)</button>}
    <p className="dv-foot">Source: commit history of tracked Canton repositories, snapshot {data.generated}{data.pulled ? `; stars, forks and activity pulled from GitHub daily, last pull ${data.pulled}` : ""}. Up to 40 top contributors are recorded per repository; names come from commit authors.</p>
  </div>;
}
