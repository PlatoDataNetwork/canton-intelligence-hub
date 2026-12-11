import { useCallback, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { DEFAULT_SCOPE, developerIndexQuery, isActive, LANG_COLORS, needsFeedIndex, rankRows, resetGithubSnapshot, SCOPE_FILTERS, SCOPE_ORDER, scopeMatches, type DevRow, type ScopeFilter } from "@/developers/data";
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
  loader: ({ context }) => context.queryClient.ensureQueryData(developerIndexQuery("main")),
  component: DevelopersPage,
  errorComponent: ({ error }) => <div className="dv"><h1>Developers</h1><p>{error instanceof Error ? error.message : "Could not load developers."}</p></div>,
});

const SORTS = { commits: "Most commits", c365: "Most commits (last year)", repos: "Most repositories", recent: "Most recent", tenure: "Longest active" } as const;

function cardStatus(d: DevRow, end: string) {
  if (isActive(d, end)) return <><i className="dv-on" />Active</>;
  if (d.last) return `${d.lp ? "Last known commit" : "Last commit"} ${d.last}`;
  return d.scope === "org" ? "Organisation member" : "Commit dates not tracked";
}

function DevelopersPage() {
  const { data: main, refetch } = useSuspenseQuery(developerIndexQuery("main"));
  const [scope, setScope] = useState<ScopeFilter>(DEFAULT_SCOPE);
  const feedQ = useQuery({ ...developerIndexQuery("feed"), enabled: needsFeedIndex(scope) });
  const [q, setQ] = useState(""); const [sort, setSort] = useState<keyof typeof SORTS>("commits");
  const [org, setOrg] = useState(""); const [lang, setLang] = useState(""); const [active, setActive] = useState(false); const [limit, setLimit] = useState(60);
  const repoMeta = useMemo(() => ({ ...main.repoMeta, ...feedQ.data?.repoMeta }), [main, feedQ.data]);
  const all = useMemo(() => {
    const rows = feedQ.data ? [...main.rows, ...feedQ.data.rows] : main.rows;
    const rank = rankRows(rows);
    return rows.map((d) => ({ d, rank: rank.get(d.id) ?? 0 }));
  }, [main, feedQ.data]);
  const scoped = useMemo(() => all.filter(({ d }) => scopeMatches(scope, d.scope)), [all, scope]);
  const orgsOf = useCallback((d: DevRow) => new Set([...d.repos.map((r) => repoMeta[r]?.o), ...d.orgs]), [repoMeta]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = scoped.filter(({ d }) =>
      (!needle || d.name.toLowerCase().includes(needle) || !!d.login?.toLowerCase().includes(needle) || d.aka.some((a) => a.toLowerCase().includes(needle)) || d.repos.some((r) => r.toLowerCase().includes(needle))) &&
      (!org || orgsOf(d).has(org)) && (!lang || d.repos.some((r) => repoMeta[r]?.l === lang)) && (!active || isActive(d, main.dailyEnd)));
    const key = { commits: (x: typeof list[0]) => x.d.commits, c365: (x: typeof list[0]) => x.d.c365 ?? 0, repos: (x: typeof list[0]) => x.d.repos.length, recent: (x: typeof list[0]) => x.d.last ? Date.parse(x.d.last) : 0, tenure: (x: typeof list[0]) => x.d.months ?? 0 }[sort];
    return list.sort((a, b) => SCOPE_ORDER[a.d.scope] - SCOPE_ORDER[b.d.scope] || key(b) - key(a) || b.d.commits - a.d.commits);
  }, [scoped, q, sort, org, lang, active, repoMeta, orgsOf, main.dailyEnd]);
  const orgs = useMemo(() => { const m = new Map<string, number>(); scoped.forEach(({ d }) => orgsOf(d).forEach((o) => o && m.set(o, (m.get(o) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]); }, [scoped, orgsOf]);
  const langs = useMemo(() => { const m = new Map<string, number>(); Object.values(repoMeta).forEach((r) => r.l && m.set(r.l, (m.get(r.l) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); }, [repoMeta]);
  const activeCount = useMemo(() => scoped.filter(({ d }) => isActive(d, main.dailyEnd)).length, [scoped, main]);
  const totalCommits = useMemo(() => scoped.reduce((s, { d }) => s + d.commits, 0), [scoped]);
  const counts = main.counts;
  const optionCount = (f: ScopeFilter) => f === "all" ? counts.canton_core + counts.directory + counts.feed + counts.org : f === "canton" ? counts.canton_core + counts.directory : counts[f];
  const loadingFeed = needsFeedIndex(scope) && !feedQ.data;

  return <div className="dv">
    <PageHeader as="header" className="page-head-inset dv-head" eyebrow={`Canton GitHub · ${Object.keys(repoMeta).length} repositories analysed`} primary="Canton Developers." secondary="One profile per person." lede="Every developer identified in the commit history of the Canton repositories we track, merged across repositories into one profile.">
      <GithubRefresh refresh={async () => { resetGithubSnapshot(); const result = await refetch(); if (needsFeedIndex(scope)) await feedQ.refetch(); if (result.error || !result.data?.pulled) throw new Error("Refresh unavailable"); }} />
    </PageHeader>
    <section className="dv-kpis" aria-busy={loadingFeed}>
      <div><span>Developers</span><b>{loadingFeed ? "…" : scoped.length.toLocaleString()}</b></div>
      <div><span>Active last 90 days</span><b>{loadingFeed ? "…" : activeCount.toLocaleString()}</b></div>
      <div><span>Commits attributed</span><b>{loadingFeed ? "…" : totalCommits.toLocaleString()}</b></div>
      <div><span>Organisations</span><b>{loadingFeed ? "…" : orgs.length.toLocaleString()}</b></div>
    </section>
    <div className="dv-tools">
      <Input type="search" name="q" autoComplete="off" spellCheck={false} placeholder="Search developer, login or repository…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} aria-label="Search developers" />
      <KitSelect value={scope} onChange={(e) => { setScope(e.target.value as ScopeFilter); setOrg(""); setLimit(60); }} aria-label="Scope">{SCOPE_FILTERS.map(([k, v]) => <option key={k} value={k}>{v} ({optionCount(k).toLocaleString()})</option>)}</KitSelect>
      <KitSelect value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</KitSelect>
      <KitSelect value={org} onChange={(e) => { setOrg(e.target.value); setLimit(60); }} aria-label="Organisation"><option value="">All organisations</option>{orgs.map(([o, n]) => <option key={o} value={o}>{o} ({n})</option>)}</KitSelect>
      <KitSelect value={lang} onChange={(e) => { setLang(e.target.value); setLimit(60); }} aria-label="Language"><option value="">All languages</option>{langs.map(([l]) => <option key={l} value={l}>{l}</option>)}</KitSelect>
      <label className="dv-check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active only</label>
      <span className="dv-count" aria-live="polite">{loadingFeed ? (feedQ.isError ? "Could not load feed developers" : "Loading developers…") : `${rows.length.toLocaleString()} ${rows.length === 1 ? "developer" : "developers"}`}</span>
    </div>
    {loadingFeed && !feedQ.isError ? <div className="dv-grid" aria-hidden>{Array.from({ length: 6 }, (_, i) => <div key={i} className="dv-card dv-skel" />)}</div> :
    rows.length === 0 ? <p className="dv-empty">No developers match these filters. <button type="button" className="dv-linkbtn" onClick={() => { setQ(""); setOrg(""); setLang(""); setActive(false); setScope("all"); }}>Clear filters and show all scopes</button></p> :
    <div className="dv-grid">{rows.slice(0, limit).map(({ d, rank }) => {
      const top = d.repos[0], meta = top ? repoMeta[top] : undefined;
      return <Link key={d.id} to="/developers/$devId" params={{ devId: d.id }} className="dv-card">
        {rank > 0 && <span className="dv-rank">#{rank}</span>}
        <DevAvatar name={d.name} login={d.login} gid={d.gid} size={52} />
        <div className="dv-cardbody"><b>{d.name}</b><small>{cardStatus(d, main.dailyEnd)}</small>
          <p>{top ? <><span className="dv-lang" style={{ background: LANG_COLORS[meta?.l ?? ""] || "var(--ink3)" }} />{top}{d.repos.length > 1 ? ` +${d.repos.length - 1} more` : ""}</> : d.orgs.length ? d.orgs.map((o) => `@${o}`).join(" · ") : null}</p>
          <div className="dv-stats">{d.scope === "org" ? <span><b>{d.orgs.length}</b> {d.orgs.length === 1 ? "org" : "orgs"}</span> : <><span><b>{d.commits.toLocaleString()}</b> commits</span><span><b>{d.repos.length}</b> repos</span>{d.months != null && <span><b>{d.months}</b> mo</span>}</>}</div></div>
      </Link>;
    })}</div>}
    {!loadingFeed && rows.length > limit && <button className="dv-more" onClick={() => setLimit(limit + 60)}>Show more ({(rows.length - limit).toLocaleString()} left)</button>}
    <p className="dv-foot">Source: commit history of tracked Canton repositories, snapshot {main.generated}, plus GitHub contributor statistics for developers outside that history{main.pulled ? `; stars, forks and activity pulled from GitHub daily, last pull ${main.pulled}` : ""}. Scope: Canton core contributes to a Canton-referencing repository, Directory to an analysed repository, Feed only to repositories the activity feed watches, Org is a public member of a tracked organisation with no tracked commits.</p>
  </div>;
}
