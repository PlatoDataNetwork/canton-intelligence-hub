/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { STAGE_LABEL } from "@/components/dashboard/registry-data";
import { num, snapshotQuery, host } from "./data";
import { COMP_LABEL, LINK_STATUS, PERIODS, REL_KIND, divergenceRows, githubModel, graphModel, heatDays, series, sortRepos, type XRepo } from "./analytics-data";
import { Avatar, Chip, Donut, Kpi, Meter, Panel, RankBars, Seg, Source } from "./kit";
import "./redesign.css";

const day = (s?: unknown) => String(s ?? "").slice(0, 10);
export const tip = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 6, color: "var(--popover-foreground)", fontSize: 12, fontFamily: "var(--font-mono)" };
const STATE_TONE: Record<string, "good" | "warn" | "quiet"> = { active: "good", slowing: "warn", dormant: "warn", archived: "quiet" };
const repoHref = (full: string) => `/app/repo/${full}`;
const pct = (v: number | null) => v == null ? "—" : `${v > 0 ? "▲ +" : v < 0 ? "▼ " : ""}${Math.round(100 * v)}%`;
export function useMounted() { const [m, s] = useState(false); useEffect(() => s(true), []); return m; }

export function PageHead({ eyebrow, title, lede, fresh, children }: { eyebrow: string; title: string; lede: string; fresh?: React.ReactNode; children?: React.ReactNode }) {
  return <header className="rd-pagehead rd-ax-head"><div><div className="rd-eyebrow"><span className="rd-live" />{eyebrow}</div><h1>{title}</h1><p>{lede}</p>{fresh && <div className="rd-fresh">{fresh}</div>}</div>{children && <div className="rd-ax-headtools">{children}</div>}</header>;
}
export function Notice({ title, children }: { title: string; children: React.ReactNode }) { return <aside className="rd-notice" role="note"><b>{title}</b> {children}</aside>; }

/** Bars for daily or monthly series; axis labels thin themselves out. */
export function SeriesBars({ data, unit, height = 240 }: { data: { label: string; v: number; tick: string }[]; unit: string; height?: number }) {
  const ok = useMounted();
  if (!data.length) return <p className="rd-empty">No observations in this window.</p>;
  return <div className="rd-chart" style={{ height }} role="img" aria-label={`${unit}, ${data[0]!.label} to ${data[data.length - 1]!.label}; total ${num(data.reduce((a, d) => a + d.v, 0))}`}>
    {ok && <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} /><XAxis dataKey="tick" tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={18} /><YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} width={44} tickFormatter={(v: number) => v >= 10000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v) : String(v)} /><Tooltip contentStyle={tip} cursor={{ fill: "var(--rd-fill)" }} labelFormatter={(_l, p) => String(p?.[0]?.payload?.label ?? "")} formatter={(v: number) => [num(v), unit]} /><Bar dataKey="v" fill="var(--brand)" radius={[2, 2, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer>}
  </div>;
}

/** 53-week calendar heatmap of the existing daily_371 series. */
function Heatmap({ G, daily }: { G: any; daily: number[] }) {
  const h = heatDays(G, daily), total = daily.reduce((a, b) => a + b, 0);
  const lvl = (v: number) => v === 0 ? 0 : 1 + Math.min(3, Math.floor(4 * Math.sqrt(v / h.max) - 1e-9));
  return <div className="rd-heat-wrap"><div className="rd-heat" role="img" aria-label={`Daily human commits over 53 weeks; ${num(total)} total; busiest day ${num(h.max)}`}>
    {Array.from({ length: h.pad }, (_, i) => <i key={"p" + i} className="pad" />)}
    {h.days.map((d) => <i key={d.d} className={`l${lvl(d.v)}`} title={`${d.d}: ${d.v} human commits`} />)}
  </div><div className="rd-heat-legend" aria-hidden>Less {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`l${l}`} />)} More</div></div>;
}

function RepoName({ r }: { r: XRepo }) {
  return <><a href={repoHref(r.full_name)}><b>{r.full_name}</b></a>{r.canton_reference && <Chip tone="blue" title="Name, description or topics mention Canton / Daml / Splice">Canton ref</Chip>}{r.description && <small className="rd-sub rd-block">{r.description}</small>}</>;
}
const StateCell = ({ r }: { r: XRepo }) => r.analysis ? <Chip tone={STATE_TONE[r.state] ?? "quiet"}>{r.state}</Chip> : <span className="rd-na" title={r.unavailable_reason}>{String(r.state || "").replace(/_/g, " ")}</span>;

/* ---------------- GitHub ---------------- */
export function GithubPage() {
  const { G, P } = useSuspenseQuery(snapshotQuery).data;
  const [per, setPer] = useState("90d"), [scope, setScope] = useState<"canton" | "all">("canton"), [sort, setSort] = useState("score"), [q, setQ] = useState(""), [lim, setLim] = useState(60);
  const m = useMemo(() => githubModel(G, P, scope, per), [G, P, scope, per]);
  const rows = useMemo(() => { const s = sortRepos(m.scopeRepos, sort, per), t = q.trim().toLowerCase(); return t ? s.filter((r: XRepo) => (r.full_name + " " + (r.description || "")).toLowerCase().includes(t)) : s; }, [m, sort, per, q]);
  const perLabel = PERIODS.find((p) => p[0] === per)![1];
  return <main className="rd rd-ax">
    <PageHead eyebrow="Intelligence · Developer analytics" title="GitHub intelligence" lede="Commit, contributor and release metrics computed from each repository's public git history; stars and descriptions from the GitHub API. A repository belongs to a project only when that project's directory profile links to it or its organisation."
      fresh={<><Source>GitHub snapshot · {day(G.generated)}</Source><Source>Method {(G as any).method}</Source></>}>
      <Seg label="Period" value={per} onChange={setPer} options={PERIODS} />
      <Seg label="Repository scope" value={scope} onChange={setScope} options={[["canton", "Canton + seed"], ["all", "All tracked"]]} />
    </PageHead>
    <div className="rd-strip" aria-label="Key figures">
      <Kpi accent label={`Human commits · ${perLabel}`} value={num(m.tot)} />
      <Kpi label="Active repositories" value={num(m.act.length)} note={`of ${num(m.an.length)} analysed`} />
      <Kpi label="Repositories in view" value={num(m.scopeRepos.length)} note={`${num(m.scopeRepos.length - m.an.length)} metadata only`} />
      <Kpi label="Tags · 12 months" value={num(m.tagsYear)} />
      <Kpi label="Repositories scored" value={num(m.scored)} note="Momentum 0–100" />
      <Kpi label="Momentum alerts" value={num(m.alerts.length)} note="90d vs prior 90d" href="#gh-alerts" />
    </div>
    <div className="rd-grid-main">
      <Panel className="span-2" title={`Human commits · ${per === "all" ? "36-month window" : perLabel}`} sub={per === "all" || per === "365d" ? "Monthly totals across analysed repositories." : "Daily totals across analysed repositories."} foot={<Source>Unit · human commits (bots excluded)</Source>}>
        <SeriesBars data={m.series} unit="commits" height={260} />
      </Panel>
      <Panel title="Language distribution" sub="Source files at HEAD by extension. File counts, not bytes." foot={<Source>Unit · files</Source>}>
        <Donut label="Language distribution" center={<><b>{m.langs.length}</b><span>languages</span></>} parts={m.langs.slice(0, 6).map((l) => ({ label: l.label, v: l.v }))} />
      </Panel>
    </div>
    <Panel title="Daily commit heatmap · 53 weeks" sub="Every day of the last year; darker cells are busier days." foot={<Source>Unit · human commits per day</Source>}><Heatmap G={G} daily={m.daily} /></Panel>
    <div className="rd-grid-2">
      <Panel title="Developer activity leaderboard" sub={`Human commits by attributed project · ${perLabel}. Seed organisations without a profile appear as organisations.`} foot={<Source>Unit · commits</Source>}>
        {m.board.length ? <RankBars rows={m.board.map((b) => (b.href ? { label: b.label, v: b.v, href: b.href } : { label: b.label, v: b.v }))} unit="commits" max={10} /> : <p className="rd-empty">No commits in this window.</p>}
      </Panel>
      <Panel id="gh-alerts" title="Momentum alerts" sub="Down ≥60% from at least 15 commits, or up ≥100% to at least 30 (90 days vs prior 90).">
        {m.alerts.length ? <ul className="rd-alerts">{m.alerts.map((x: any) => <li key={x.r.full_name}><a href={repoHref(x.r.full_name)}><span className="rd-alert-n">{x.r.full_name}</span><span className="mono">{num(x.p)} → {num(x.c)}</span><Chip tone={x.d == null || x.d > 0 ? "good" : "warn"}>{x.d == null ? "new" : pct(x.d)}</Chip></a></li>)}</ul> : <p className="rd-empty">No repository crosses either threshold.</p>}
      </Panel>
    </div>
    <Panel className="rd-tablepanel" title="Repositories" sub="Analysed repositories first, then metadata-only listings." tools={<><input className="rd-search" type="search" placeholder="Filter repositories" aria-label="Filter repositories" value={q} onChange={(e) => setQ(e.target.value)} /><Seg label="Sort repositories" value={sort} onChange={setSort} options={[["score", "Momentum"], ["commits", "Commits"], ["recent", "Recent"], ["stars", "Stars"]]} /></>}
      foot={<><span>Showing {num(Math.min(lim, rows.length))} of {num(rows.length)}</span>{rows.length > lim && <button type="button" className="rd-linkbtn" onClick={() => setLim(lim + 60)}>Show 60 more</button>}</>}>
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Repository</th><th scope="col">State</th><th scope="col" className="n">Commits {perLabel}</th><th scope="col" className="n">Contributors</th><th scope="col" className="n">Stars</th><th scope="col">Last human commit</th><th scope="col">Latest tag</th><th scope="col">Momentum</th></tr></thead>
        <tbody>{rows.slice(0, lim).map((r: XRepo) => { const a = r.analysis; return <tr key={r.full_name}><td><RepoName r={r} /></td><td><StateCell r={r} /></td><td className="n">{a ? num(a.windows[per].commits) : "—"}</td><td className="n">{a ? num(a.windows[per].contributors) : "—"}</td><td className="n">{num(r.stars)}</td><td className="mono">{a?.last_human_commit || "—"}</td><td className="mono">{a?.tags?.latest?.name || "—"}</td><td><Meter v={r.momentum.score} label={`Momentum ${r.full_name}`} /></td></tr>; })}
          {!rows.length && <tr><td colSpan={8} className="rd-empty">No repositories match “{q}”.</td></tr>}</tbody></table></div>
    </Panel>
    <div className="rd-grid-2">
      <Panel title="Dormant & slowing" sub="No human commit in 90+ days (slowing) or 365+ (dormant); at least 20 lifetime commits.">
        {m.dormant.length ? <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Repository</th><th scope="col">State</th><th scope="col" className="n">Idle days</th><th scope="col">Last commit</th></tr></thead><tbody>{m.dormant.map((r: XRepo) => <tr key={r.full_name}><td><a href={repoHref(r.full_name)}>{r.full_name}</a></td><td><StateCell r={r} /></td><td className="n">{num(r.idle_days)}</td><td className="mono">{r.analysis.last_human_commit}</td></tr>)}</tbody></table></div> : <p className="rd-empty">None.</p>}
      </Panel>
      <Panel title="Release timeline" sub="Most recent git tags across analysed repositories.">
        {m.tags.length ? <ol className="rd-timeline">{m.tags.map((t: any) => <li key={t.repo + t.name}><time>{t.date}</time><a href={repoHref(t.repo)}>{t.repo}</a><code>{t.name}</code></li>)}</ol> : <p className="rd-empty">No tags.</p>}
      </Panel>
    </div>
    <div className="rd-grid-2">
      <Panel title="Contributor collaboration" sub="Repository pairs sharing contributors active in the last year (matched on hashed commit e-mail).">
        {m.pairs.length ? <RankBars rows={m.pairs.map(([k, v]) => ({ label: k, v }))} unit="shared contributors" max={8} /> : <p className="rd-empty">No shared contributors found.</p>}
      </Panel>
      <Panel title="Pull requests & issues · 90 days" sub="GitHub search API; collected only for the most active repositories while unauthenticated.">
        {m.prAn.length ? <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Repository</th><th scope="col" className="n">PRs opened</th><th scope="col" className="n">Merged</th><th scope="col" className="n">Median merge</th><th scope="col" className="n">Issues opened</th><th scope="col" className="n">Closed</th><th scope="col" className="n">Open</th></tr></thead>
          <tbody>{m.prAn.map((r: XRepo) => { const a = r.activity, h = a.pr_merge_hours_median; return <tr key={r.full_name}><td><a href={repoHref(r.full_name)}>{r.full_name}</a></td><td className="n">{num(a.prs_opened_90d)}</td><td className="n">{num(a.prs_merged_90d)}</td><td className="n">{h != null ? (h < 48 ? h + " h" : (h / 24).toFixed(1) + " d") : "—"}</td><td className="n">{num(a.issues_opened_90d)}</td><td className="n">{num(a.issues_closed_90d)}</td><td className="n">{num(a.issues_open_now)}</td></tr>; })}</tbody></table></div> : <p className="rd-empty">Not collected yet — GitHub search API quota not spent on this pass.</p>}
      </Panel>
    </div>
    {m.pend.length > 0 && <Notice title={`${m.pend.length} linked organisation${m.pend.length === 1 ? "" : "s"} not listed.`}>{m.pend.map(([o, v]: [string, any]) => `${o} (${String(v.status).replace(/_/g, " ")})`).join(", ")}.</Notice>}
  </main>;
}

/* ---------------- Repository ---------------- */
const SIGNALS: [string, string][] = [["ci", "CI configuration"], ["tests", "Test files"], ["codeowners", "CODEOWNERS"], ["dependency_bot", "Dependency update bot"], ["lockfile", "Dependency lockfile"], ["security_policy", "Security policy"], ["license_file", "Licence file"], ["readme", "README"], ["docs_dir", "docs/ directory"], ["contributing", "CONTRIBUTING"], ["daml_project", "Daml sources / daml.yaml"], ["container", "Container / Helm"]];
const MISSING_WHY: Record<string, string> = { releases: "Not applicable: the repository has never tagged a release", responsiveness: "Not collected: PR/issue data needs GitHub API quota", process: "Not collected: tree snapshot unavailable", docs_integration: "Not collected: tree snapshot unavailable" };

export function RepoPage({ full }: { full: string }) {
  const { G, P } = useSuspenseQuery(snapshotQuery).data;
  const r: XRepo = (G.repos as XRepo[]).find((x) => x.full_name === full);
  const [range, setRange] = useState("all");
  if (!r) return <main className="rd rd-ax"><nav className="rd-crumbs" aria-label="Breadcrumb"><Link to="/app/github">GitHub</Link></nav><h1>Unknown repository</h1><p className="rd-empty">“{full}” is not in the GitHub snapshot. <Link to="/app/github">Back to all repositories</Link></p></main>;
  const a = r.analysis, m = r.momentum, t = a?.tree;
  return <main className="rd rd-ax rd-prof">
    <nav className="rd-crumbs" aria-label="Breadcrumb"><Link to="/app/github">GitHub intelligence</Link><span aria-hidden>/</span><span aria-current="page">{r.full_name}</span></nav>
    <header className="rd-prof-h rd-repo-h">
      <Avatar name={r.org || r.full_name} size={64} />
      <div className="rd-prof-id">
        <div className="rd-prof-badges">{a ? <Chip tone={STATE_TONE[r.state] ?? "quiet"}>{r.state}</Chip> : <Chip tone="quiet">metadata only</Chip>}{r.language && <Chip>{r.language}</Chip>}<Chip>{r.license || "no licence detected"}</Chip>{r.archived && <Chip tone="warn">archived</Chip>}{r.fork && <Chip>fork</Chip>}{a && <Chip title="Inferred from name and file mix; sets the activity scale used in the score">type: {a.type}</Chip>}</div>
        <h1>{r.full_name}</h1><p>{r.description || "No description on GitHub."}</p>
        <div className="rd-prof-links">{r.projects.map((id: string) => <a key={id} className="rd-btnlink" href={`/app/project/${id}`}>{P[id]?.name || id}</a>)}<a className="rd-btnlink quiet" href={r.url} target="_blank" rel="noopener noreferrer">Open on GitHub ↗</a></div>
      </div>
      <div className="rd-repo-score"><span>Developer momentum</span><b>{m.score != null ? m.score.toFixed(1) : "—"}</b><small>{m.score != null ? `${m.weight_covered}% of weight measured` : "Not scored"}</small></div>
    </header>
    <div className="rd-strip" aria-label="Key figures">
      <Kpi accent label="Commits · 90d" value={a ? num(a.windows["90d"].commits) : "—"} note={a ? `${num(a.commits_prev_90d)} prior 90d` : "Not analysed"} />
      <Kpi label="Contributors · 90d" value={a ? num(a.windows["90d"].contributors) : "—"} note={a ? `${num(a.contributors_total)} all time` : undefined} />
      <Kpi label="Stars" value={num(r.stars)} note={`${num(r.forks)} forks`} />
      <Kpi label="Tags · 12 months" value={a ? num(a.tags.last_365d) : "—"} note={a?.tags?.latest ? `latest ${a.tags.latest.name}` : undefined} />
      <Kpi label="Retention" value={a?.retention_90d != null ? `${Math.round(100 * a.retention_90d)}%` : "—"} note="Prior quarter's contributors returning" />
      <Kpi label="Last push" value={<span className="mono">{day(r.pushed_at)}</span>} note={r.idle_days != null ? `${num(r.idle_days)} idle days` : undefined} />
    </div>
    <Panel title="Attribution" sub="Why this repository is attached to a project.">
      <ul className="rd-evid">{(r.evidence || []).map((e: any, i: number) => <li key={i}>{e.project && <a href={`/app/project/${e.project}`}><b>{P[e.project]?.name || e.project}</b></a>}<span>{e.evidence}</span>{e.url && <a href={e.url} target="_blank" rel="noopener noreferrer">source ↗</a>}</li>)}</ul>
    </Panel>
    {!a ? <Notice title="History not analysed.">{r.unavailable_reason}. Listed with GitHub metadata only; last push {day(r.pushed_at)}.</Notice> : <>
      <div className="rd-grid-main">
        <Panel className="span-2" title="Commit history" sub="Human commits from the repository's public history." tools={<Seg label="Timeframe" value={range} onChange={setRange} options={[["90d", "90D"], ["365d", "1Y"], ["all", "36M"]]} />}><SeriesBars data={series(G, [r], range)} unit="commits" height={240} /></Panel>
        <Panel title="Momentum components" sub={m.score != null ? `Missing components are dropped and the rest re-weighted, never counted as zero. ${m.method}, calculated ${m.calculated}.` : `Not scored: ${m.excluded || "excluded"}`}>
          {m.components ? <ul className="rd-comp">{Object.entries(m.components).map(([k, v]: [string, any]) => <li key={k}><span>{COMP_LABEL[k]}<em>{(G as any).weights[k]}%</em></span>{v != null ? <Meter v={100 * v} label={COMP_LABEL[k]!} /> : <span className="rd-na" title={MISSING_WHY[k]}>n/a</span>}</li>)}</ul> : <p className="rd-empty">No component breakdown.</p>}
        </Panel>
      </div>
      <Panel title="Daily heatmap · 53 weeks"><Heatmap G={G} daily={a.daily_371} /></Panel>
      <div className="rd-grid-2">
        <Panel title="Activity windows"><div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Window</th><th scope="col" className="n">Human commits</th><th scope="col" className="n">Contributors</th></tr></thead><tbody>{PERIODS.map(([k, l]) => <tr key={k}><td>{l}</td><td className="n">{num(a.windows[k].commits)}</td><td className="n">{num(a.windows[k].contributors)}</td></tr>)}</tbody></table></div>
          <dl className="rd-facts rd-facts-1"><div><dt>First / last commit</dt><dd className="mono">{a.first_commit} → {a.last_commit}</dd></div><div><dt>Bot commits excluded</dt><dd>{num(a.commits_bot)} of {num(a.commits_total)}</dd></div><div><dt>Concentration (1y)</dt><dd>{a.concentration ? `top contributor ${Math.round(100 * a.concentration.top1_share)}%, top three ${Math.round(100 * a.concentration.top3_share)}%; ${a.concentration.contributors_for_half} account for half` : "No commits in the last year"}</dd></div><div><dt>Tags</dt><dd>{a.tags.total ? `${num(a.tags.total)} total, ${a.tags.last_365d} in 12 months; latest ${a.tags.latest.name} (${a.tags.latest.days_ago} days ago)` : "none"}</dd></div></dl>
        </Panel>
        <Panel title="Engineering signals" sub="Files present at HEAD. A signal found is not proof of quality; a signal missing is not proof of absence." foot={<span>Not collected: test coverage, static analysis, vulnerabilities, audits, advisories.</span>}>
          {t ? <ul className="rd-signals">{SIGNALS.map(([k, l]) => <li key={k} className={t[k] ? "on" : ""}><i aria-hidden />{l}<span className="sr-only">{t[k] ? ": found" : ": not found"}</span></li>)}<li className="files">{num(t.files)} files at HEAD</li></ul> : <p className="rd-empty">Tree snapshot could not be fetched.</p>}
        </Panel>
      </div>
      <Panel className="rd-tablepanel" title="Contributors" sub={`${num(a.contributors_total)} human commit authors. Names as written in public commits; no identity or employer inferred.`}>
        <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Author</th><th scope="col" className="n">Commits</th><th scope="col" className="n">1y</th><th scope="col" className="n">Active months</th><th scope="col">First → last</th></tr></thead><tbody>{a.contributors.slice(0, 15).map((c: any) => <tr key={c.id || c.name}><td>{c.name}</td><td className="n">{num(c.commits)}</td><td className="n">{num(c.commits_365d)}</td><td className="n">{c.active_months}</td><td className="mono">{c.first} → {c.last}</td></tr>)}</tbody></table></div>
      </Panel>
      <Panel title="Pull requests & issues · 90 days">
        {r.activity && r.activity.prs_opened_90d != null ? <div className="rd-strip">{[["prs_opened_90d", "PRs opened"], ["prs_merged_90d", "PRs merged"], ["issues_opened_90d", "Issues opened"], ["issues_closed_90d", "Issues closed"], ["prs_open_now", "Open PRs now"], ["issues_open_now", "Open issues now"]].map(([k, l]) => <Kpi key={k} size="sm" label={l!} value={num(r.activity[k!])} />)}</div> : <p className="rd-empty">{MISSING_WHY["responsiveness"]} — not collected for this repository.</p>}
      </Panel>
    </>}
  </main>;
}

/* ---------------- Graph ---------------- */
export function GraphPage({ focus }: { focus?: string }) {
  const { R, P, repoBy } = useSuspenseQuery(snapshotQuery).data;
  const nav = useNavigate();
  const g = useMemo(() => graphModel(R, P, repoBy, focus), [R, P, repoBy, focus]);
  const [hl, setHl] = useState<string | null>(null), [show, setShow] = useState({ p: true, r: true, a: true });
  const W = 900, H = 600, cx = W / 2, cy = H / 2, RX = 330, RY = 235, p = g.p;
  const go = (id: string) => nav({ to: "/app/graph", search: { focus: id } });
  const pick = (v: string) => { const hit = R.projects.find((x) => x.name.toLowerCase() === v.toLowerCase()); if (hit) go(hit.id); };
  const counts = { p: g.nodes.filter((n) => n.t === "p").length, r: g.nodes.filter((n) => n.t === "r").length, a: g.nodes.filter((n) => n.t === "a").length };
  return <main className="rd rd-ax">
    <PageHead eyebrow="Analysis · Intelligence graph" title={p.name} lede="Related projects, attributed repositories and Canton roles around one entity. Every edge is backed by a quoted source — nothing is inferred from name similarity. Select a project node to re-centre.">
      <label className="rd-graph-q"><span className="sr-only">Centre on a project</span><input className="rd-search" type="search" list="rd-gl" placeholder="Centre on a project…" onChange={(e) => pick(e.target.value)} /><datalist id="rd-gl">{R.projects.map((x) => <option key={x.id} value={x.name} />)}</datalist></label>
      <a className="rd-btnlink" href={`/app/project/${p.id}`}>Open profile →</a>
    </PageHead>
    <div className="rd-strip" aria-label="Graph summary">
      <Kpi accent label="Relationships" value={num(g.rel.length)} note="Evidence-cited edges" />
      <Kpi label="Connected projects" value={num(g.total)} note={g.total > 26 ? "26 most-connected drawn" : "All drawn"} />
      <Kpi label="Repositories" value={num(counts.r)} note="Top 10 by 1y commits" />
      <Kpi label="Roles & utilities" value={num(counts.a)} note="Official directory tags" />
    </div>
    <div className="rd-graph-layout">
      <Panel title="Relationship map" sub="Hover or focus a node to highlight it." tools={<div className="rd-legend" role="group" aria-label="Show node types">{([["p", "Projects", "brand"], ["r", "Repositories", "repo"], ["a", "Roles / utilities", "attr"]] as const).map(([k, l, c]) => <button key={k} type="button" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}><i className={`lg-${c}`} />{l} <b>{counts[k]}</b></button>)}</div>}>
        {g.nodes.length ? <div className="rd-graph"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Graph centred on ${p.name} with ${g.nodes.length} connected nodes`}>
          {g.nodes.map((n, i) => {
            if (!show[n.t]) return null;
            const ang = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, g.nodes.length), x = cx + RX * Math.cos(ang), y = cy + RY * Math.sin(ang), right = Math.cos(ang) > 0.25, left = Math.cos(ang) < -0.25;
            const href = n.t === "p" ? `/app/graph?focus=${n.id}` : n.t === "r" ? repoHref(n.id) : `/app/registry?${(n as any).k}=${encodeURIComponent(n.label)}`;
            const dim = hl && hl !== n.id ? " dim" : "";
            return <a key={n.id} href={href} className={`gn gn-${n.t}${dim}`} onMouseEnter={() => setHl(n.id)} onMouseLeave={() => setHl(null)} onFocus={() => setHl(n.id)} onBlur={() => setHl(null)} onClick={(e) => { if (n.t === "p") { e.preventDefault(); go(n.id); } }}>
              <title>{n.t === "p" ? `${n.label}: ${n.kinds.join(" · ")}` : n.t === "r" ? `${n.id} — repository linked from the profile` : `${n.label} — ${(n as any).k === "role" ? "Canton role" : "Network utility"}`}</title>
              <line x1={cx} y1={cy} x2={x} y2={y} strokeWidth={n.t === "p" ? Math.min(3, n.n) : 1} strokeDasharray={n.t === "a" ? "3 4" : undefined} />
              {n.t === "r" ? <rect x={x - 6} y={y - 6} width={12} height={12} rx={2} /> : <circle cx={x} cy={y} r={n.t === "p" ? 7 : 5} />}
              <text x={x + (right ? 12 : left ? -12 : 0)} y={y + (right || left ? 4 : Math.sin(ang) > 0 ? 22 : -14)} textAnchor={right ? "start" : left ? "end" : "middle"}>{n.label.length > 26 ? n.label.slice(0, 25) + "…" : n.label}</text>
            </a>;
          })}
          <circle cx={cx} cy={cy} r={13} className="gn-center" /><text x={cx} y={cy + 32} textAnchor="middle" className="gn-center-t">{p.name}</text>
        </svg></div> : <p className="rd-empty">No relationships, repositories or roles found for this project in the crawled sources.</p>}
      </Panel>
      <Panel title="Connected projects" sub="By number of cited relationships.">
        {Object.keys(g.neigh).length ? <ul className="rd-peers rd-peers-tight">{Object.keys(g.neigh).sort((a, b) => g.neigh[b]!.length - g.neigh[a]!.length).slice(0, 12).map((o) => <li key={o}><a href={`/app/graph?focus=${o}`} onClick={(e) => { e.preventDefault(); go(o); }} onMouseEnter={() => setHl(o)} onMouseLeave={() => setHl(null)}><Avatar name={P[o]?.name || o} logo={P[o]?.logo} size={28} /><span><b>{P[o]?.name || o}</b><small>{[...new Set(g.neigh[o]!.map((e) => REL_KIND[e.kind] || e.kind))].join(" · ")}</small></span></a></li>)}</ul> : <p className="rd-empty">No related projects.</p>}
      </Panel>
    </div>
    <Panel className="rd-tablepanel" title="Evidence" sub={`${g.rel.length} relationship${g.rel.length === 1 ? "" : "s"}${g.total > 26 ? ` · graph shows the 26 most-connected of ${g.total} projects` : ""}.`}>
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Related project</th><th scope="col">Relationship</th><th scope="col">Evidence</th></tr></thead>
        <tbody>{g.rel.map((e, i) => { const o = P[e.a === p.id ? e.b : e.a]; return <tr key={i}><td className="nowrap">{o ? <a href={`/app/graph?focus=${o.id}`} onClick={(ev) => { ev.preventDefault(); go(o.id); }}>{o.name}</a> : "—"}</td><td><Chip tone="blue">{REL_KIND[e.kind] || e.kind}</Chip></td><td className="rd-sub">{e.evidence}{e.url && <> · <a href={e.url} target="_blank" rel="noopener noreferrer">source</a></>}</td></tr>; })}
          {!g.rel.length && <tr><td colSpan={3} className="rd-empty">None.</td></tr>}</tbody></table></div>
    </Panel>
  </main>;
}

/* ---------------- Adoption ---------------- */
export function AdoptionPage() {
  const { R } = useSuspenseQuery(snapshotQuery).data;
  const [stage, setStage] = useState<string>("all"), [q, setQ] = useState("");
  const st: Record<string, number> = {}; R.projects.forEach((p) => (st[p.adoption.stage] = (st[p.adoption.stage] || 0) + 1));
  const all = R.projects.filter((p) => p.adoption.stage_index >= 1).sort((a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions);
  const rows = all.filter((p) => (stage === "all" || p.adoption.stage === stage) && (!q || p.name.toLowerCase().includes(q.toLowerCase())));
  return <main className="rd rd-ax">
    <PageHead eyebrow="Analysis · Institutional adoption index" title="Adoption evidence ladder" lede="Each project sits at the highest stage for which a sentence exists in the official directory or canton.network news. Stages follow published keyword rules and quote the sentence that triggered them." fresh={<Source>Registry snapshot · {day(R.generated)}</Source>} />
    <Notice title="Read this as “what has been claimed”, not “what is true”.">No transaction volume, deployment or commercial activity is independently verified, and no on-chain data is connected. A “production” or “volume” stage means a source used that language about the project.</Notice>
    <div className="rd-ladder" role="group" aria-label="Filter by stage">
      <button type="button" aria-pressed={stage === "all"} onClick={() => setStage("all")}><span>All evidenced</span><b>{num(all.length)}</b></button>
      {R.stages.map((s, i) => <button key={s} type="button" aria-pressed={stage === s} onClick={() => setStage(s)} disabled={!st[s]}><span><em>{i}</em>{STAGE_LABEL[s] ?? s}</span><b>{num(st[s] || 0)}</b><i style={{ width: `${((st[s] || 0) / Math.max(1, ...Object.values(st))) * 100}%` }} /></button>)}
    </div>
    <Panel className="rd-tablepanel" title={stage === "all" ? "Projects with evidence" : STAGE_LABEL[stage] ?? stage} sub="Strongest supporting sentence per project." tools={<input className="rd-search" type="search" aria-label="Search projects" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} />} foot={<span>{num(rows.length)} projects</span>}>
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Project</th><th scope="col">Stage</th><th scope="col">Strongest supporting sentence</th><th scope="col" className="n">News</th></tr></thead>
        <tbody>{rows.map((p: any) => { const e = p.adoption.evidence[p.adoption.stage][0]; return <tr key={p.id}><td><a className="rd-namecell" href={`/app/project/${p.id}`}><Avatar name={p.name} logo={p.logo} size={28} /><b>{p.name}</b></a></td>
          <td className="nowrap"><span className="rd-steps" aria-hidden>{R.stages.map((s, i) => <i key={s} className={i <= p.adoption.stage_index && p.adoption.evidence[s] ? "on" : ""} />)}</span>{STAGE_LABEL[p.adoption.stage]}</td>
          <td className="rd-quote">“{e.quote.slice(0, 260)}{e.quote.length > 260 ? "…" : ""}” <small className="rd-sub">· {e.source}{e.date ? " · " + e.date : ""}</small></td><td className="n">{p.adoption.news_mentions}</td></tr>; })}
          {!rows.length && <tr><td colSpan={4} className="rd-empty">No projects match.</td></tr>}</tbody></table></div>
    </Panel>
  </main>;
}

/* ---------------- Divergence ---------------- */
export function DivergencePage() {
  const { R, repoBy } = useSuspenseQuery(snapshotQuery).data;
  const rows = useMemo(() => divergenceRows(R, repoBy), [R, repoBy]);
  const [sig, setSig] = useState("all");
  const kinds: [string, string, "warn" | "blue" | "quiet"][] = [["up-down", "Announcements up, engineering down", "warn"], ["quiet-build", "Engineering strong, no recent announcements", "blue"], ["no-code", "Announcements, no public code linked", "quiet"]];
  const shown = rows.filter((x) => sig === "all" || x.sig![2] === sig);
  return <main className="rd rd-ax">
    <PageHead eyebrow="Analysis · Divergence monitor" title="Divergence Monitor" lede="Projects where public attention and engineering activity move in different directions. Prompts for research, not evidence of commercial success or misconduct." fresh={<Source>Registry + GitHub snapshots · {day(R.generated)}</Source>} />
    <div className="rd-sigcards" role="group" aria-label="Filter by signal">
      <button type="button" aria-pressed={sig === "all"} onClick={() => setSig("all")}><span>All flagged</span><b>{num(rows.length)}</b><small>projects crossing a rule</small></button>
      {kinds.map(([k, l, t]) => <button key={k} type="button" className={`t-${t}`} aria-pressed={sig === k} onClick={() => setSig(k)}><span>{l}</span><b>{num(rows.filter((x) => x.sig![2] === k).length)}</b></button>)}
    </div>
    <Notice title="Community side is a proxy.">Social engagement is not connected, so “attention” is the count of canton.network news items naming the project in the last 180 days against the 180 before. Engineering is human commits in the last 90 days against the prior 90. Many institutions build in private repositories — absent public code is not a negative signal.</Notice>
    <Panel className="rd-tablepanel" title="Flagged projects" foot={<span>{num(shown.length)} shown</span>}>
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Project</th><th scope="col">Signal</th><th scope="col">Attention · news 180d vs prior</th><th scope="col">Engineering · commits 90d vs prior</th><th scope="col" className="n">Trend</th></tr></thead>
        <tbody>{shown.map((x) => { const mx = Math.max(1, x.recent, x.prior), gm = Math.max(1, x.g.c90, x.g.prev90); return <tr key={x.p.id}><td><a className="rd-namecell" href={`/app/project/${x.p.id}`}><Avatar name={x.p.name} logo={x.p.logo} size={28} /><b>{x.p.name}</b></a></td><td><Chip tone={x.sig![1]}>{x.sig![0]}</Chip></td>
          <td><span className="rd-pair"><i className="now" style={{ width: `${(x.recent / mx) * 100}%` }} /><i style={{ width: `${(x.prior / mx) * 100}%` }} /><b className="mono">{x.recent} / {x.prior}</b></span></td>
          <td>{x.g.n ? <span className="rd-pair"><i className="now" style={{ width: `${(x.g.c90 / gm) * 100}%` }} /><i style={{ width: `${(x.g.prev90 / gm) * 100}%` }} /><b className="mono">{num(x.g.c90)} / {num(x.g.prev90)}</b></span> : <span className="rd-na">no public code</span>}</td>
          <td className="n">{pct(x.dev)}</td></tr>; })}
          {!shown.length && <tr><td colSpan={5} className="rd-empty">No project crosses a threshold in this snapshot.</td></tr>}</tbody></table></div>
    </Panel>
    <Panel title="Rules"><ul className="rd-rules"><li><Chip tone="warn">Announcements up, engineering down</Chip>≥2 news items in 180 days and more than the prior 180, with commits down ≥40% from at least 15.</li><li><Chip tone="blue">Engineering strong, no recent announcements</Chip>≥40 commits in 90 days, not declining, zero news items in 180 days.</li><li><Chip tone="quiet">Announcements, no public code linked</Chip>≥3 news items in 180 days and no repository linked from either directory profile.</li></ul></Panel>
  </main>;
}

/* ---------------- Community ---------------- */
export function CommunityPage() {
  const { R } = useSuspenseQuery(snapshotQuery).data;
  const f: any = R.community.forum, s = f.stats, miss = (R.coverage as any).not_crawled?.find((x: any) => x.status === "restricted");
  const [win, setWin] = useState<"7_days" | "30_days" | "last_day">("30_days");
  const soc: Record<string, number> = {}; R.projects.forEach((p) => p.links.forEach((l) => { if (["x", "linkedin", "discord", "telegram", "youtube", "medium"].includes(l.type)) soc[l.type] = (soc[l.type] || 0) + 1; }));
  const MET: [string, string, string | null][] = [["Active users", "active_users", null], ["Participating users", "participating_users", null], ["New users", "users", "users_count"], ["New topics", "topics", "topics_count"], ["Posts", "posts", "posts_count"], ["Likes", "likes", "likes_count"]];
  const cats = (f.categories || []).filter((c: any) => c.topics).sort((a: any, b: any) => b.topics - a.topics);
  return <main className="rd rd-ax">
    <PageHead eyebrow="Analysis · Community intelligence" title="Community" lede="What is measurable today without authorised platform APIs: the public Canton Forum, and which channels each project publishes. Follower counts, engagement, sentiment and a health score are not shown because their inputs are not connected."
      fresh={<><Source>Canton Forum · fetched {day(f.fetched_at)}</Source><Source>Online since {f.created || "—"}</Source></>}>
      {s && <Seg label="Forum window" value={win} onChange={setWin} options={[["last_day", "1D"], ["7_days", "7D"], ["30_days", "30D"]]} />}
    </PageHead>
    {s ? <div className="rd-strip" aria-label="Canton Forum statistics">{MET.map(([l, k, all], i) => <Kpi key={k} accent={i === 0} label={l} value={num(s[`${k}_${win}`] ?? 0)} note={all ? `${num(s[all])} all time` : undefined} />)}</div> : <Notice title="Forum statistics unavailable.">The statistics endpoint did not answer.</Notice>}
    <div className="rd-grid-main">
      <Panel className="span-2" title="Forum topics by category" sub="Topic count per forum category; posts shown on hover." foot={<a href={f.url} target="_blank" rel="noopener noreferrer">{host(f.url || "forum.canton.network")} ↗</a>}>
        {cats.length ? <RankBars rows={cats.map((c: any) => ({ label: `${c.name} · ${num(c.posts)} posts`, v: c.topics }))} unit="topics" max={10} /> : <p className="rd-empty">No category data.</p>}
      </Panel>
      <Panel title="Published channels" sub="Projects linking each platform from their profile. Presence only — no audience figures.">
        <Donut label="Published channels" center={<><b>{num(Object.values(soc).reduce((a, b) => a + b, 0))}</b><span>links</span></>} parts={Object.entries(soc).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, v }))} />
      </Panel>
    </div>
    {s && <Panel className="rd-tablepanel" title="Forum statistics · all windows"><div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Metric</th><th scope="col" className="n">Last day</th><th scope="col" className="n">7 days</th><th scope="col" className="n">30 days</th><th scope="col" className="n">All time</th></tr></thead><tbody>{MET.map(([l, k, all]) => <tr key={k}><td>{l}</td><td className="n">{num(s[k + "_last_day"])}</td><td className="n">{num(s[k + "_7_days"])}</td><td className="n">{num(s[k + "_30_days"])}</td><td className="n">{all ? num(s[all]) : "—"}</td></tr>)}</tbody></table></div></Panel>}
    <Panel title="Not connected" sub={miss?.reason}>
      <ul className="rd-offgrid">{[["X / Twitter", "followers, posting frequency, engagement"], ["LinkedIn", "followers, post engagement"], ["Discord", "members, active contributors"], ["Telegram", "members, message volume"], ["YouTube", "subscribers, views"], ["Sentiment & themes", "needs the message text above"], ["Community Health Score", "all six components depend on the above"]].map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span><Chip tone="quiet">restricted</Chip></li>)}</ul>
    </Panel>
  </main>;
}

/* ---------------- Sources ---------------- */
const SRC_NAME: Record<string, string> = { official: "canton.network/ecosystem (all pages)", wiki: "canton.wiki/projects + profiles", official_news: "canton.network news, press, blog", forum: "forum.canton.network statistics" };
const REC: [string, string][] = [["official_extracted", "Official listings extracted"], ["wiki_extracted", "Independent listings extracted"], ["news_extracted", "News items extracted"], ["canonical_projects", "Canonical projects after merge"], ["listed_by_both", "Corroborated by both directories"], ["official_only", "Official directory only"], ["independent_only", "Independent directory only"], ["requiring_review", "Flagged for analyst review"]];
export function SourcesPage() {
  const { R, G, P } = useSuspenseQuery(snapshotQuery).data;
  const c: any = R.coverage, lc: Record<string, number> = {}; R.projects.forEach((p) => p.links.forEach((l) => (lc[l.status || "unknown"] = (lc[l.status || "unknown"] || 0) + 1)));
  const links = Object.values(lc).reduce((a, b) => a + b, 0);
  const orgs = Object.entries(G.orgs as Record<string, any>).sort((a, b) => b[1].repo_count - a[1].repo_count);
  const [oq, setOq] = useState("");
  const att = (v: any) => [...new Set((v.evidence || []).map((e: any) => e.project).filter(Boolean))] as string[];
  return <main className="rd rd-ax">
    <PageHead eyebrow="Provenance · Sources" title="Sources & crawl coverage" lede="What was fetched, what was not, and why. robots.txt is honoured, each host is hit at most once a second, and no access control is bypassed." fresh={<><Source>Registry · {day(R.generated)}</Source><Source>GitHub · {day(G.generated)}</Source></>} />
    <div className="rd-strip" aria-label="Coverage figures">
      <Kpi accent label="Canonical projects" value={num(c.records.canonical_projects ?? 0)} note={`${num(c.records.listed_by_both ?? 0)} corroborated by both`} />
      <Kpi label="Pages processed" value={num(c.sources.reduce((a: number, s: any) => a + (s.processed || 0), 0))} note={`${num(c.sources.reduce((a: number, s: any) => a + (s.discovered || 0), 0))} discovered`} />
      <Kpi label="Links checked" value={num(links)} note={`${num(lc["reachable"] || 0)} reachable`} />
      <Kpi label="GitHub organisations" value={num(orgs.length)} />
      <Kpi label="Pending sources" value={num((c.not_crawled || []).length)} />
      <Kpi label="Crawl failures" value={num((c.failures || []).length)} />
    </div>
    <Panel className="rd-tablepanel" title="Crawl coverage" sub="Per source, from discovery to processing.">
      <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Source</th><th scope="col">Processed of discovered</th><th scope="col" className="n">Skipped (robots)</th><th scope="col" className="n">Inaccessible</th><th scope="col" className="n">Failed</th><th scope="col">Last success</th></tr></thead>
        <tbody>{c.sources.map((s: any) => <tr key={s.source}><td>{SRC_NAME[s.source] || s.source}</td><td><span className="rd-pair one"><i className="now" style={{ width: `${(s.processed / Math.max(1, s.discovered)) * 100}%` }} /><b className="mono">{num(s.processed)} / {num(s.discovered)}</b></span></td><td className="n">{num(s.skipped)}</td><td className="n">{num(s.inaccessible)}</td><td className="n">{num(s.failed)}</td><td className="mono">{s.last_success || "—"}</td></tr>)}</tbody></table></div>
    </Panel>
    <div className="rd-grid-2">
      <Panel title="Records" foot={<span>Flagged = listed only by the independent directory, or no description from any source.</span>}>
        <RankBars rows={REC.map(([k, l]) => ({ label: l, v: c.records[k] ?? 0 }))} unit="records" max={8} />
      </Panel>
      <Panel title="Link checks" sub={`${num(links)} links across all projects.`}>
        <Donut label="Link check outcomes" center={<><b>{num(links)}</b><span>links</span></>} parts={Object.entries(lc).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: LINK_STATUS[k]?.[0] ?? k, v }))} />
      </Panel>
    </div>
    <Panel title="Sources in the brief not yet providing data">
      <ul className="rd-offgrid">{(c.not_crawled || []).map((s: any) => <li key={s.source}><b>{s.source.startsWith("http") ? <a href={s.source} target="_blank" rel="noopener noreferrer">{host(s.source)} ↗</a> : s.source}</b><span>{s.reason}</span><Chip tone={s.status === "pending" ? "warn" : "quiet"}>{s.status}</Chip></li>)}</ul>
    </Panel>
    <Panel className="rd-tablepanel" title="GitHub organisations" sub="Seed organisations from the brief, plus every organisation or repository linked from a project profile." tools={<input className="rd-search" type="search" aria-label="Filter organisations" placeholder="Filter organisations" value={oq} onChange={(e) => setOq(e.target.value)} />}>
      <div className="rd-table-wrap rd-table-tall"><table className="rd-table"><thead><tr><th scope="col">Organisation</th><th scope="col">Status</th><th scope="col" className="n">Repos</th><th scope="col">Scope</th><th scope="col">Attributed to</th></tr></thead>
        <tbody>{orgs.filter(([o]) => o.toLowerCase().includes(oq.toLowerCase())).map(([o, v]) => <tr key={o}><td><a href={`https://github.com/${o}`} target="_blank" rel="noopener noreferrer">{o}</a></td><td><Chip tone={v.status === "ok" ? "good" : "warn"}>{String(v.status).replace(/_/g, " ")}</Chip></td><td className="n">{num(v.repo_count)}</td><td className="rd-sub">{v.scope || "seed organisation: all public repositories"}</td><td>{att(v).map((id, i) => <span key={id}>{i ? ", " : ""}<a href={`/app/project/${id}`}>{P[id]?.name || id}</a></span>)}{!att(v).length && <span className="rd-sub">network-level</span>}</td></tr>)}
          {Object.entries(((G as any).unlisted || {}) as Record<string, any>).filter(([o]) => o.toLowerCase().includes(oq.toLowerCase())).map(([o, v]) => <tr key={"u" + o}><td>{o}</td><td><Chip tone="warn">{String(v.status).replace(/_/g, " ")}</Chip></td><td className="n">—</td><td className="rd-sub">single repository link</td><td>{att(v).map((id, i) => <span key={id}>{i ? ", " : ""}<a href={`/app/project/${id}`}>{P[id]?.name || id}</a></span>)}</td></tr>)}</tbody></table></div>
    </Panel>
    {(c.failures || []).length > 0 && <Panel className="rd-tablepanel" title="Crawl failures"><div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">URL</th><th scope="col">Outcome</th><th scope="col" className="n">Status</th><th scope="col">At</th></tr></thead><tbody>{c.failures.map((f: any, i: number) => <tr key={i}><td className="mono">{f.url}</td><td>{f.outcome}</td><td className="n">{f.status}</td><td className="mono">{f.at}</td></tr>)}</tbody></table></div></Panel>}
  </main>;
}

/* ---------------- Methodology ---------------- */
const METHOD: [string, string][] = [
  ["Activity", "Human commits in 90 days on a log scale (ceiling 300 for software, 80 for docs, 60 for examples), blended 75/25 with the change against the prior 90 days."],
  ["Contributors", "Mean of: distinct authors in 90 days (log scale, ceiling 20), share of last quarter's authors who returned, and one minus the top author's share of the year's commits."],
  ["Releases", "Git tags in 12 months (12 = full marks) and recency of the latest tag. Not applicable to repositories that have never tagged."],
  ["Responsiveness", "PRs merged ÷ opened, issues closed ÷ opened, and median time-to-merge, all over 90 days. Requires API data."],
  ["Process", "Share of six signals present at HEAD: CI, tests, CODEOWNERS, dependency bot, lockfile, security policy."],
  ["Docs & integration", "README, docs directory, CONTRIBUTING, Daml sources, and a link from an ecosystem directory."],
  ["Missing data", "A component that is not collected or not applicable is dropped and the remaining weights are rescaled. The share of weight actually measured is shown beside every score; below 50% no score is given."],
  ["Exclusions", "Forks, archived repositories, meta repositories and repositories with fewer than five human commits are not scored. Commits by identifiable bots and automation accounts are excluded throughout; merge commits are not counted."],
  ["Limits", "Public history only. Organisations that publish periodic bulk syncs of private work will read as less active than they are. A score describes public engineering cadence, not product quality, security or commercial traction."],
];
const SECTIONS: [string, string, string][] = [
  ["attribution", "Repository attribution", "A repository is attached to a project only when that project's directory profile links to the repository or to its organisation, or when the organisation is one of the three seed organisations named in the brief. For organisations with more than 100 public repositories, only repositories whose name, description or topics mention Canton or Daml are tracked. For smaller organisations all repositories are listed, and commit history is analysed for those referencing Canton plus the twelve most recently pushed."],
  ["merge", "Registry merge", "Listings merge when their normalised names or directory slugs are identical, or when they share a website domain and one name is a prefix of the other. A shared domain alone becomes a relationship, not a merge. Where sources disagree both values are kept with their source."],
  ["stages", "Adoption stages", "Announced: named in a canton.network news item. Pilot: a source sentence about the project uses pilot, proof-of-concept, testnet or trial language. Production: live, mainnet, launched, processes or settles. Measurable volume: production language with a figure. Recurring volume: a figure with daily or monthly cadence. Sentences are quoted; none is verified against on-chain or third-party data."],
  ["privacy", "Privacy", "Contributor metrics use the author name written in public commits. E-mail addresses are used only to de-duplicate authors and are stored as salted hashes. No real-world identity or employer is inferred from a handle or from commit volume."],
];
export function MethodPage() {
  const { G } = useSuspenseQuery(snapshotQuery).data;
  const w = (G as any).weights as Record<string, number>;
  return <main className="rd rd-ax">
    <PageHead eyebrow="Provenance · Methodology" title="Methodology" lede={`How records are merged, attributed, scored and staged. Version ${(G as any).method}.`} />
    <div className="rd-method">
      <nav className="rd-toc" aria-label="Methodology sections"><b>On this page</b><ol><li><a href="#score">Momentum score</a></li>{SECTIONS.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ol></nav>
      <div className="rd-method-main">
        <Panel id="score" title="Developer Momentum Score (0–100)" sub="Six weighted components; weights sum to 100%.">
          <div className="rd-weights">{Object.entries(w).map(([k, v]) => <div key={k} style={{ flexGrow: v }} title={`${COMP_LABEL[k]}: ${v}%`}><b>{v}%</b><span>{COMP_LABEL[k]}</span></div>)}</div>
          <dl className="rd-facts rd-facts-1">{METHOD.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        </Panel>
        {SECTIONS.map(([id, t, d]) => <Panel key={id} id={id} title={t}><p className="rd-sub rd-para">{d}</p></Panel>)}
      </div>
    </div>
  </main>;
}
