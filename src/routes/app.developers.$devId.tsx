import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { developersQuery, githubLink, isActive, LANG_COLORS, type Repo } from "@/developers/data";
import { DevAvatar } from "@/developers/Avatar";
import { aggregateGithubDays } from "@/research/github-snapshot";
import "@/developers/developers.css";

export const Route = createFileRoute("/app/developers/$devId")({
  head: () => ({ meta: [{ title: "Developer profile — Canton Developers — CantonSignals" }, { name: "description", content: "Canton GitHub contributor profile: repositories, commits, activity and collaborators." }, { property: "og:title", content: "Developer profile — Canton Developers" }, { property: "og:description", content: "Canton GitHub contributor profile: repositories, commits, activity and collaborators." }, { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(developersQuery),
  component: DeveloperProfile,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Heatmap({ days, end }: { days: number[]; end: string }) {
  const endD = new Date(end + "T00:00:00Z"), n = days.length;
  const start = new Date(endD.getTime() - (n - 1) * 86_400_000), pad = start.getUTCDay();
  const cells: (number | null)[] = [...Array(pad).fill(null), ...days];
  const weeks = Math.ceil(cells.length / 7), max = Math.max(1, ...days);
  const lvl = (v: number) => v === 0 ? 0 : v <= max * 0.15 ? 1 : v <= max * 0.4 ? 2 : v <= max * 0.7 ? 3 : 4;
  const monthLabels: { w: number; m: string }[] = [];
  for (let w = 0; w < weeks; w++) { const d = new Date(start.getTime() + (w * 7 - pad) * 86_400_000); if (d.getUTCDate() <= 7) monthLabels.push({ w, m: MONTHS[d.getUTCMonth()]! }); }
  return <div className="dv-heat-wrap" ref={(el) => { if (el) el.scrollLeft = el.scrollWidth; }}><div className="dv-heat" style={{ gridTemplateColumns: `28px repeat(${weeks}, 11px)` }}>
    <span />{Array.from({ length: weeks }, (_, w) => <span key={w} className="dv-hm">{monthLabels.find((x) => x.w === w)?.m ?? ""}</span>)}
    {[0, 1, 2, 3, 4, 5, 6].map((r) => [<span key={`l${r}`} className="dv-hd">{r === 1 ? "Mon" : r === 3 ? "Wed" : r === 5 ? "Fri" : ""}</span>,
      ...Array.from({ length: weeks }, (_, w) => { const v = cells[w * 7 + r]; const date = new Date(start.getTime() + (w * 7 + r - pad) * 86_400_000).toISOString().slice(0, 10);
        return v == null ? <span key={`${r}-${w}`} /> : <span key={`${r}-${w}`} className={`dv-c l${lvl(v)}`} title={`${v} commits on ${date}`} style={{ animationDelay: `${w * 8}ms` }} />; })])}
  </div><div className="dv-legend">Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`dv-c l${l}`} />)} More</div></div>;
}

function RepoCard({ r, mine, since }: { r: Repo; mine: number; since: string }) {
  return <a className="dv-repo" href={r.u} target="_blank" rel="noreferrer">
    <div className="dv-repo-t"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path fill="currentColor" d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z" /></svg>
      <b>{r.n}</b><span className="dv-pub">Public</span></div>
    <p>{r.d || "No description provided."}</p>
    <div className="dv-repo-m">{r.l && <span><i className="dv-lang" style={{ background: LANG_COLORS[r.l] || "var(--ink3)" }} />{r.l}</span>}<span>★ {r.s.toLocaleString()}</span><span>⑂ {r.f.toLocaleString()}</span><span className="dv-mine">{mine.toLocaleString()} commits · since {since.slice(0, 7)}</span></div>
  </a>;
}

function DeveloperProfile() {
  const { devId } = Route.useParams();
  const { data } = useSuspenseQuery(developersQuery);
  const rank = data.developers.findIndex((d) => d.id === devId);
  const dev = data.developers[rank];
  const [year, setYear] = useState<string>("all");
  const [showAll] = useState(false);
  const [tab, setTab] = useState<"overview" | "repos" | "commits">("overview");

  const view = useMemo(() => {
    if (!dev) return null;
    const repos = dev.repos.map((x) => ({ x, r: data.repos[x[0]] })).filter((y): y is { x: typeof y.x; r: Repo } => !!y.r);
    const activity = aggregateGithubDays(repos.map(({ r }) => r), data.dailyEnd);
    const langs = new Map<string, number>(); repos.forEach(({ x, r }) => r.l && langs.set(r.l, (langs.get(r.l) || 0) + x[1]));
    const langList = [...langs].sort((a, b) => b[1] - a[1]); const langTotal = langList.reduce((s, l) => s + l[1], 0) || 1;
    const orgs = [...new Set(repos.map(({ r }) => r.o))];
    const peers = new Map<string, { id: string; name: string; shared: number }>();
    data.developers.forEach((p) => { if (p.id === dev.id) return; const shared = p.repos.filter((x) => dev.repos.some((y) => y[0] === x[0])).length; if (shared) peers.set(p.id, { id: p.id, name: p.name, shared }); });
    const years = [...new Set(dev.repos.flatMap((x) => { const out: string[] = []; for (let y = +x[3].slice(0, 4); y <= +x[4].slice(0, 4); y++) out.push(String(y)); return out; }))].sort().reverse();
    return { repos, day: activity.days, dayEnd: activity.end, langList, langTotal, orgs, peers: [...peers.values()].sort((a, b) => b.shared - a.shared).slice(0, 12), years };
  }, [dev, data]);

  if (!dev || !view) return <div className="dv"><h1>Developer not found</h1><p><Link to="/app/developers">Back to all developers</Link></p></div>;
  const active = isActive(dev, data.dailyEnd);
  const shown = view.repos.filter(({ x }) => year === "all" || (x[3].slice(0, 4) <= year && x[4].slice(0, 4) >= year));
  const yearCommits = shown.reduce((s, { x }) => s + (year === "all" ? x[1] : x[1]), 0);

  return <div className="dv dv-profile">
    <Link to="/app/developers" className="dv-back">← All developers</Link>
    <div className="dv-layout">
      <aside className="dv-side">
        <DevAvatar name={dev.name} size={260} />
        <h1>{dev.name}</h1>
        {dev.aka.length > 0 && <p className="dv-aka">Also commits as {dev.aka.join(", ")}</p>}
        <a className="dv-follow" href={githubLink(dev.name)} target="_blank" rel="noreferrer">View on GitHub ↗</a>
        <p className="dv-bio">Contributes to {dev.repos.length} Canton {dev.repos.length === 1 ? "repository" : "repositories"} across {view.orgs.length} {view.orgs.length === 1 ? "organisation" : "organisations"}.</p>
        <ul className="dv-facts">
          <li><b>#{rank + 1}</b> of {data.developers.length.toLocaleString()} Canton developers by commits</li>
          <li>{active ? <><i className="dv-on" />Active in the last 90 days</> : <>Last commit {dev.last}</>}</li>
          <li>First Canton commit {dev.first}</li>
          <li>{view.orgs.map((o) => <a key={o} href={`https://github.com/${o}`} target="_blank" rel="noreferrer">@{o}</a>).reduce<React.ReactNode[]>((a, el, i) => i ? [...a, " · ", el] : [el], [])}</li>
        </ul>
        <h3>Languages</h3>
        <div className="dv-langbar">{view.langList.map(([l, n]) => <i key={l} title={`${l} ${Math.round((n / view.langTotal) * 100)}%`} style={{ width: `${(n / view.langTotal) * 100}%`, background: LANG_COLORS[l] || "var(--ink3)" }} />)}</div>
        <ul className="dv-langs">{view.langList.slice(0, 6).map(([l, n]) => <li key={l}><i className="dv-lang" style={{ background: LANG_COLORS[l] || "var(--ink3)" }} />{l} <span>{Math.round((n / view.langTotal) * 100)}%</span></li>)}</ul>
        {view.peers.length > 0 && <><h3>Works alongside</h3><div className="dv-peers">{view.peers.map((p) => <Link key={p.id} to="/app/developers/$devId" params={{ devId: p.id }} title={`${p.name} · ${p.shared} shared repos`}><DevAvatar name={p.name} size={34} /></Link>)}</div></>}
      </aside>
      <main className="dv-main">
        <div className="dv-tabs" role="tablist">{([["overview", "Overview", null], ["repos", "Repositories", dev.repos.length], ["commits", "Commits", dev.commits]] as const).map(([k, l, n]) => <button type="button" role="tab" aria-selected={tab === k} key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}{n != null && <em>{n.toLocaleString()}</em>}</button>)}</div>
        {tab === "repos" && <><h2>All repositories ({shown.length})</h2><div className="dv-repos">{shown.map(({ x, r }) => <RepoCard key={x[0]} r={r} mine={x[1]} since={x[3]} />)}</div></>}
        {tab === "commits" && <><h2>{dev.commits.toLocaleString()} commits across {view.repos.length} {view.repos.length === 1 ? "repository" : "repositories"}</h2>
          <ol className="dv-timeline">{shown.map(({ x, r }) => <li key={x[0]}><span className="dv-tl-dot" /><div><b>{x[1].toLocaleString()} commits</b> to <a href={r.u} target="_blank" rel="noreferrer">{x[0]}</a> · <a href={`${r.u}/commits`} target="_blank" rel="noreferrer">view commits ↗</a><small>{x[3]} → {x[4]} · {x[2].toLocaleString()} in the last year</small><span className="dv-tl-bar"><i style={{ width: `${(x[1] / Math.max(1, dev.repos[0]![1])) * 100}%` }} /></span></div></li>)}</ol></>}
        {tab === "overview" && <>
        <h2>{year === "all" ? "Repositories" : `Repositories active in ${year}`}</h2>
        <div className="dv-repos">{(showAll ? shown : shown.slice(0, 6)).map(({ x, r }) => <RepoCard key={x[0]} r={r} mine={x[1]} since={x[3]} />)}</div>
        {shown.length > 6 && <button className="dv-more" onClick={() => setTab("repos")}>Show all {shown.length}</button>}
        </>}
        <div className="dv-act">
          <div className="dv-act-main">
            <h2>{dev.c365.toLocaleString()} commits in the last year</h2>
            <div className="dv-box"><Heatmap days={view.day} end={view.dayEnd} /><p className="dv-note">Daily commit activity across the repositories {dev.name} contributes to (all contributors), to {view.dayEnd}.</p></div>
            <h2>Contribution activity</h2>
            <ol className="dv-timeline">{dev.repos.slice(0, 12).map((x) => <li key={x[0]}><span className="dv-tl-dot" /><div><b>{x[1].toLocaleString()} commits</b> to <a href={data.repos[x[0]]?.u} target="_blank" rel="noreferrer">{x[0]}</a><small>{x[3]} → {x[4]} · {x[2].toLocaleString()} in the last year</small>
              <span className="dv-tl-bar"><i style={{ width: `${(x[1] / dev.repos[0]![1]) * 100}%` }} /></span></div></li>)}</ol>
          </div>
          <nav className="dv-years" aria-label="Year">{["all", ...view.years].map((y) => <button key={y} className={year === y ? "on" : ""} onClick={() => setYear(y)}>{y === "all" ? "All" : y}</button>)}</nav>
        </div>
        <p className="dv-foot">{yearCommits.toLocaleString()} commits shown. Source: tracked Canton repositories, snapshot {data.generated}{data.pulled ? `; stars, forks and activity pulled from GitHub daily, last pull ${data.pulled}` : ""}.</p>
      </main>
    </div>
  </div>;
}
