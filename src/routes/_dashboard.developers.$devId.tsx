import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { developerQuery, githubLink, isActive, LANG_COLORS, type DevRepo, type Repo } from "@/developers/data";
import { OpenInCrm } from "@/crm/OpenInCrm";
import { DevAvatar } from "@/developers/Avatar";
import { aggregateGithubDays } from "@/research/github-snapshot";
import "@/developers/developers.css";

export const Route = createFileRoute("/_dashboard/developers/$devId")({
  head: () => ({ meta: [{ title: "Developer profile — Canton Developers — CantonSignals" }, { name: "description", content: "Canton GitHub contributor profile: repositories, commits, activity and collaborators." }, { property: "og:title", content: "Developer profile — Canton Developers" }, { property: "og:description", content: "Canton GitHub contributor profile: repositories, commits, activity and collaborators." }, { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(developerQuery(params.devId)),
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

function RepoCard({ r, mine, since }: { r: Repo; mine: number; since: string | null }) {
  return <a className="dv-repo" href={r.u} target="_blank" rel="noreferrer">
    <div className="dv-repo-t"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path fill="currentColor" d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z" /></svg>
      <b>{r.n}</b><span className="dv-pub">Public</span></div>
    <p>{r.x ? "Repository details unavailable from GitHub." : r.d || "No description provided."}</p>
    <div className="dv-repo-m">{r.l && <span><i className="dv-lang" style={{ background: LANG_COLORS[r.l] || "var(--ink3)" }} />{r.l}</span>}{r.s != null && <span>★ {r.s.toLocaleString()}</span>}{r.f != null && <span>⑂ {r.f.toLocaleString()}</span>}<span className="dv-mine">{mine.toLocaleString()} commits{since ? ` · since ${since.slice(0, 7)}` : ""}</span></div>
  </a>;
}

const span = (x: DevRepo) => x[3] && x[4] ? `${x[3]} → ${x[4]}` : x[4] ? `last commit ${x[4]}` : "commit dates not tracked";
const lastYear = (x: DevRepo) => x[2] != null ? ` · ${x[2].toLocaleString()} in the last year` : "";

function DeveloperProfile() {
  const { devId } = Route.useParams();
  const { data } = useSuspenseQuery(developerQuery(devId));
  const [year, setYear] = useState<string>("all");
  const [showAll] = useState(false);
  const [tab, setTab] = useState<"overview" | "repos" | "commits">("overview");
  const dev = data?.dev;

  const view = useMemo(() => {
    if (!data || !dev) return null;
    const repos = dev.repos.map((x) => ({ x, r: data.repos[x[0]] })).filter((y): y is { x: DevRepo; r: Repo } => !!y.r);
    const activity = aggregateGithubDays(repos.map(({ r }) => r).filter((r) => r.day.length > 0), new Date().toISOString().slice(0, 10));
    const langs = new Map<string, number>(); repos.forEach(({ x, r }) => r.l && langs.set(r.l, (langs.get(r.l) || 0) + x[1]));
    const langList = [...langs].sort((a, b) => b[1] - a[1]); const langTotal = langList.reduce((s, l) => s + l[1], 0) || 1;
    const orgs = [...new Map([...repos.map(({ r }) => r.o), ...(dev.aorgs ?? [])].map((o) => [o.toLowerCase(), o])).values()];
    const years = [...new Set(dev.repos.flatMap((x) => { const out: string[] = []; if (!x[3] || !x[4]) return out; for (let y = +x[3].slice(0, 4); y <= +x[4].slice(0, 4); y++) out.push(String(y)); return out; }))].sort().reverse();
    return { repos, day: activity.days, dayEnd: activity.end, langList, langTotal, orgs, peers: dev.peers ?? [], years };
  }, [dev, data]);

  if (!data || !dev || !view) return <div className="dv"><h1>Developer not found</h1><p><Link to="/developers">Back to all developers</Link></p></div>;
  const active = isActive(dev, view.dayEnd);
  const where = dev.scope === "feed" || dev.scope === "org" ? "tracked" : "Canton";
  const shown = view.repos.filter(({ x }) => year === "all" || (!!x[3] && !!x[4] && x[3].slice(0, 4) <= year && x[4].slice(0, 4) >= year));
  const yearCommits = shown.reduce((s, { x }) => s + x[1], 0);
  const top = Math.max(1, dev.repos[0]?.[1] ?? 1);
  const blog = dev.blog ? (/^https?:\/\//i.test(dev.blog) ? dev.blog : `https://${dev.blog}`) : null;

  return <div className="dv dv-profile">
    <Link to="/developers" className="dv-back">← All developers</Link>
    <div className="dv-layout">
      <aside className="dv-side">
        <DevAvatar name={dev.name} login={dev.login ?? null} gid={dev.gid ?? null} size={260} />
        <h1>{dev.name}</h1>
        {dev.login && dev.login.toLowerCase() !== dev.name.toLowerCase() && <p className="dv-aka">@{dev.login}</p>}
        {dev.aka.length > 0 && <p className="dv-aka">Also commits as {dev.aka.join(", ")}</p>}
        <a className="dv-follow" href={githubLink(dev.name, dev.login)} target="_blank" rel="noreferrer">View on GitHub ↗</a>
        <OpenInCrm crmKey={dev.login ?? dev.id} className="dv-follow" />
        <p className="dv-bio">{dev.repos.length ? <>Contributes to {dev.repos.length} {where} {dev.repos.length === 1 ? "repository" : "repositories"} across {view.orgs.length} {view.orgs.length === 1 ? "organisation" : "organisations"}.</> : <>Public member of {view.orgs.length} tracked {view.orgs.length === 1 ? "organisation" : "organisations"}, with no commits in the repositories we track.</>}</p>
        <ul className="dv-facts">
          {dev.rank != null && dev.rankOf != null && <li><b>#{dev.rank}</b> of {dev.rankOf.toLocaleString()} {dev.rankGroup === "feed" ? "feed developers" : "Canton developers"} by commits</li>}
          {dev.repos.length > 0 && <li>{active ? <><i className="dv-on" />Active in the last 90 days</> : dev.last ? <>{dev.lp ? "Last known commit" : "Last commit"} {dev.last}</> : <>Commit dates not tracked</>}</li>}
          {dev.first && <li>First {where} commit {dev.first}</li>}
          {view.orgs.length > 0 && <li>{view.orgs.map((o) => <a key={o} href={`https://github.com/${o}`} target="_blank" rel="noreferrer">@{o}</a>).reduce<React.ReactNode[]>((a, el, i) => i ? [...a, " · ", el] : [el], [])}</li>}
        </ul>
        {(dev.company || dev.location || blog || dev.x) && <ul className="dv-extra">
          {dev.company && <li><span>Company</span>{dev.company}</li>}
          {dev.location && <li><span>Location</span>{dev.location}</li>}
          {blog && <li><span>Website</span><a href={blog} target="_blank" rel="noreferrer nofollow">{dev.blog}</a></li>}
          {dev.x && <li><span>X</span><a href={`https://x.com/${dev.x}`} target="_blank" rel="noreferrer nofollow">@{dev.x}</a></li>}
        </ul>}
        {view.langList.length > 0 && <><h3>Languages</h3>
        <div className="dv-langbar">{view.langList.map(([l, n]) => <i key={l} title={`${l} ${Math.round((n / view.langTotal) * 100)}%`} style={{ width: `${(n / view.langTotal) * 100}%`, background: LANG_COLORS[l] || "var(--ink3)" }} />)}</div>
        <ul className="dv-langs">{view.langList.slice(0, 6).map(([l, n]) => <li key={l}><i className="dv-lang" style={{ background: LANG_COLORS[l] || "var(--ink3)" }} />{l} <span>{Math.round((n / view.langTotal) * 100)}%</span></li>)}</ul></>}
        {view.peers.length > 0 && <><h3>Works alongside</h3><div className="dv-peers">{view.peers.map(([id, name, login, gid, shared]) => <Link key={id} to="/developers/$devId" params={{ devId: id }} title={`${name} · ${shared} shared ${shared === 1 ? "repo" : "repos"}`} aria-label={name}><DevAvatar name={name} login={login} gid={gid} size={34} /></Link>)}</div></>}
      </aside>
      <main className="dv-main">
        {dev.repos.length === 0 ? <><h2>No tracked commits</h2><p className="dv-note">{dev.name} is a public member of {view.orgs.map((o) => `@${o}`).join(", ")}. Commits, repositories and activity appear here once they contribute to a repository Canton Signals tracks.</p></> : <>
        <div className="dv-tabs" role="tablist">{([["overview", "Overview", null], ["repos", "Repositories", dev.repos.length], ["commits", "Commits", dev.commits]] as const).map(([k, l, n]) => <button type="button" role="tab" aria-selected={tab === k} key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}{n != null && <em>{n.toLocaleString()}</em>}</button>)}</div>
        {tab === "repos" && <><h2>All repositories ({shown.length})</h2><div className="dv-repos">{shown.map(({ x, r }) => <RepoCard key={x[0]} r={r} mine={x[1]} since={x[3]} />)}</div></>}
        {tab === "commits" && <><h2>{dev.commits.toLocaleString()} commits across {view.repos.length} {view.repos.length === 1 ? "repository" : "repositories"}</h2>
          <ol className="dv-timeline">{shown.map(({ x, r }) => <li key={x[0]}><span className="dv-tl-dot" /><div><b>{x[1].toLocaleString()} commits</b> to <a href={r.u} target="_blank" rel="noreferrer">{x[0]}</a> · <a href={`${r.u}/commits`} target="_blank" rel="noreferrer">view commits ↗</a><small>{span(x)}{lastYear(x)}</small><span className="dv-tl-bar"><i style={{ width: `${(x[1] / top) * 100}%` }} /></span></div></li>)}</ol></>}
        {tab === "overview" && <>
        <h2>{year === "all" ? "Repositories" : `Repositories active in ${year}`}</h2>
        <div className="dv-repos">{(showAll ? shown : shown.slice(0, 6)).map(({ x, r }) => <RepoCard key={x[0]} r={r} mine={x[1]} since={x[3]} />)}</div>
        {shown.length > 6 && <button className="dv-more" onClick={() => setTab("repos")}>Show all {shown.length}</button>}
        </>}
        <div className="dv-act">
          <div className="dv-act-main">
            <h2>{dev.c365 == null ? "Activity in the last year" : `${dev.c365.toLocaleString()}${dev.cp ? "+" : ""} commits in the last year`}</h2>
            {view.day.length > 0 && <div className="dv-box"><Heatmap days={view.day} end={view.dayEnd} /><p className="dv-note">Daily commit activity across the repositories {dev.name} contributes to (all contributors), to {view.dayEnd}.</p></div>}
            {dev.cp && <p className="dv-note">Some repositories report only a commit total for {dev.name}, so last-year commits and dates there are not known.</p>}
            <h2>Contribution activity</h2>
            <ol className="dv-timeline">{dev.repos.slice(0, 12).map((x) => <li key={x[0]}><span className="dv-tl-dot" /><div><b>{x[1].toLocaleString()} commits</b> to <a href={data.repos[x[0]]?.u ?? `https://github.com/${x[0]}`} target="_blank" rel="noreferrer">{x[0]}</a><small>{span(x)}{lastYear(x)}</small>
              <span className="dv-tl-bar"><i style={{ width: `${(x[1] / top) * 100}%` }} /></span></div></li>)}</ol>
          </div>
          {view.years.length > 0 && <nav className="dv-years" aria-label="Year">{["all", ...view.years].map((y) => <button key={y} className={year === y ? "on" : ""} onClick={() => setYear(y)}>{y === "all" ? "All" : y}</button>)}</nav>}
        </div></>}
        <p className="dv-foot">{dev.repos.length ? `${yearCommits.toLocaleString()} commits shown. ` : ""}Source: {dev.id.startsWith("gh-") ? "GitHub contributor statistics and public profile" : "tracked Canton repositories"}{data.pulled ? `; stars, forks and activity pulled from GitHub daily, last pull ${data.pulled}` : ""}.</p>
      </main>
    </div>
  </div>;
}
