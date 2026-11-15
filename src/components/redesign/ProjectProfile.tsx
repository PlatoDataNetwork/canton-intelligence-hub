import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink, Github, Globe } from "lucide-react";
import { STAGE_LABEL, VERIF } from "@/components/dashboard/registry-data";
import { Button } from "@/components/ui/button";
import { host, monthlyCommits, num, projectGit, snapshotQuery, type Proj } from "./data";
import { Avatar, Chip, Kpi, Meter, Panel, SectionNav, Source, TrendChart } from "./kit";
import "./redesign.css";

const LIVE_TABS: [string, string][] = [["brief", "Intelligence briefing"], ["market", "Token market"], ["web", "Website capture"], ["social", "Social"], ["evidence", "Evidence"], ["analyst", "Analyst"]];
const VT: Record<string, string> = { good: "good", blue: "blue", warn: "warn" };
const day = (s?: string | null) => (s || "").slice(0, 10);
type Spot = { id: string; pid: string; title: string; desc: string };

function analyse(p: Proj, repos: number) {
  const site = p.website || p.links.find((l) => l.type === "website")?.url || "";
  window.postMessage({ type: "ci:analyse", project: { id: p.id, name: p.name, website: site, category: [...(p.categories || []), ...(p.roles || [])].slice(0, 3).join(", "), summary: (p.tagline?.text || p.descriptions[0]?.text || "").slice(0, 600), git: repos } }, window.location.origin);
}

/** Native project profile built only from the registry + GitHub snapshots. Live tabs stay in the existing workspace. */
export function ProjectProfile({ id }: { id: string }) {
  const { R, P, repoBy } = useSuspenseQuery(snapshotQuery).data;
  const spots = useQuery({ queryKey: ["spotlights"], staleTime: 3600_000, queryFn: async () => (await (await fetch("/canton/research/spotlights.json")).json()) as Spot[] }).data;
  const p = P[id];
  const x = useMemo(() => {
    if (!p) return null;
    const repos = (repoBy[p.id] || []).slice().sort((a, b) => (b.momentum.score ?? -1) - (a.momentum.score ?? -1));
    const git = projectGit(repos);
    const rels = R.relationships.filter((r) => r.a === p.id || r.b === p.id).map((r) => ({ ...r, other: P[r.a === p.id ? r.b : r.a] }));
    const news = R.news.filter((n) => n.projects.includes(p.id)).sort((a, b) => (b.published || "").localeCompare(a.published || ""));
    const cat = p.categories[0];
    const peers = cat ? R.projects.filter((q) => q.id !== p.id && q.categories.includes(cat)).sort((a, b) => b.completeness - a.completeness).slice(0, 4) : [];
    return { repos, git, rels, news, peers, cat, monthly: monthlyCommits(repos).slice(-24) };
  }, [p, R, P, repoBy]);
  if (!p || !x) return <main className="rd"><h1>Unknown project</h1><p><Link to="/app/registry">Back to the registry</Link></p></main>;
  const v = VERIF[p.verification] ?? ["", ""];
  const site = p.website || p.links.find((l) => l.type === "website")?.url;
  const gh = p.links.find((l) => l.type === "github")?.url;
  const others = p.links.filter((l) => l.type !== "website" && l.type !== "github");
  const facts = Object.entries(p.facts).filter(([, f]) => f.value);
  const spot = spots?.find((s) => s.pid === p.id);
  const sections: [string, string][] = [["overview", "Overview"], ...(facts.length ? [["details", "Details"]] as [string, string][] : []), ...(x.repos.length ? [["development", "Development"]] as [string, string][] : []), ...(x.rels.length ? [["relationships", "Relationships"]] as [string, string][] : []), ...(x.news.length ? [["news", "News"]] as [string, string][] : []), ["sources", "Sources"], ...(x.peers.length || spot ? [["related", "Related"]] as [string, string][] : [])];
  const live = (t: string) => `/app/project/${encodeURIComponent(p.id)}?tab=${t}`;

  return (
    <main className="rd rd-prof">
      <nav className="rd-crumbs" aria-label="Breadcrumb"><Link to="/app/registry">Registry</Link><span aria-hidden>/</span><span aria-current="page">{p.name}</span></nav>
      <header className="rd-prof-h">
        <Avatar name={p.name} logo={p.logo} size={72} />
        <div className="rd-prof-id">
          <div className="rd-prof-badges"><span className={`rd-ver t-${VT[v[1]] ?? "quiet"}`}><i />{v[0]}</span>{[...p.categories, ...p.roles].slice(0, 4).map((c) => <Chip key={c}>{c}</Chip>)}<Chip tone={x.repos.length ? "brand" : "quiet"}><Github className="size-3" />{x.repos.length ? "Git connected" : "No Git data"}</Chip></div>
          <h1>{p.name}</h1>
          <p>{p.tagline?.text || p.descriptions[0]?.text || "No description in the source directories."}</p>
          <div className="rd-prof-links">
            {site && <a className="rd-btnlink" href={site} target="_blank" rel="noopener noreferrer"><Globe className="size-4" />{host(site)}</a>}
            {gh && <a className="rd-btnlink" href={gh} target="_blank" rel="noopener noreferrer"><Github className="size-4" />{gh.replace(/^https?:\/\/(www\.)?github\.com\//, "")}</a>}
            {others.map((l) => <a key={l.url} className="rd-btnlink quiet" href={l.url} target="_blank" rel="noopener noreferrer">{l.type}</a>)}
          </div>
        </div>
        <div className="rd-prof-cta">
          <Button className="rd-primary" onClick={() => analyse(p, x.repos.length)}><i className="pa-orb" />Analyse with Agent</Button>
          <a className="rd-btnlink" href={live("brief")}>Open research workspace <ExternalLink className="size-3" /></a>
        </div>
      </header>

      <div className="rd-strip rd-prof-kpis" aria-label="Key figures">
        <Kpi size="md" accent label="Adoption evidence" value={STAGE_LABEL[p.adoption.stage] ?? p.adoption.stage} note={`${p.adoption.news_mentions} news mention${p.adoption.news_mentions === 1 ? "" : "s"}`} />
        <Kpi size="md" label="Momentum score" value={x.git.score != null ? x.git.score.toFixed(1) : "—"} note={x.repos.length ? "Commit-weighted, 0–100" : "No repositories linked"} />
        <Kpi size="md" label="Public repositories" value={num(x.repos.length)} note={x.repos.length ? `${num(x.repos.reduce((a, r) => a + r.stars, 0))} stars total` : undefined} />
        <Kpi size="md" label="Commits · 365d" value={x.git.an.length ? num(x.git.c365) : "—"} note={x.git.an.length ? `${num(x.git.c90)} in last 90d` : "Not analysed"} />
        <Kpi size="md" label="Relationships" value={num(p.relationship_count)} note="Evidence-cited" />
        <Kpi size="md" label="Record completeness" value={`${p.completeness}%`}><Meter v={p.completeness} label="Record completeness" /></Kpi>
      </div>

      <div className="rd-prof-body">
        <aside className="rd-prof-nav"><SectionNav items={sections} label="Profile sections" />
          <div className="rd-livebox"><b>Live workspace</b><p>Market, website and analyst views fetch public data on demand.</p>{LIVE_TABS.map(([t, l]) => <a key={t} href={live(t)}>{l} →</a>)}</div>
        </aside>
        <div className="rd-prof-main">
          <Panel id="overview" title="Overview" sub="Descriptions as published by each source directory.">
            <div className="rd-quotes">{p.descriptions.length ? p.descriptions.map((d) => <blockquote key={d.url + d.text.slice(0, 20)}><p>{d.text}</p><footer><Source><a href={d.url} target="_blank" rel="noopener noreferrer">{d.source}</a></Source></footer></blockquote>) : <p className="rd-empty">No description in the source directories.</p>}</div>
            {(p.utilities.length > 0 || p.roles.length > 0) && <div className="rd-taggroups">{p.roles.length > 0 && <div><span>Canton roles</span>{p.roles.map((r) => <a key={r} href={`/app/registry?role=${encodeURIComponent(r)}`} className="rd-chip">{r}</a>)}</div>}{p.utilities.length > 0 && <div><span>Network utilities</span>{p.utilities.map((r) => <a key={r} href={`/app/registry?util=${encodeURIComponent(r)}`} className="rd-chip">{r}</a>)}</div>}</div>}
          </Panel>
          {facts.length > 0 && <Panel id="details" title="Project details" sub="Each fact links to the source it was extracted from.">
            <dl className="rd-facts">{facts.map(([k, f]) => <div key={k}><dt>{k}</dt><dd>{f.value}{f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="rd-factsrc" aria-label={`${k} source: ${f.source}`}>{f.source}</a>}</dd></div>)}</dl>
          </Panel>}
          {x.repos.length > 0 && <Panel id="development" title="Development activity" sub="Human commits per month across this project's analysed repositories (last 24 months)." foot={<><Source>GitHub snapshot</Source><a href={live("github")}>Full GitHub view →</a></>}>
            {x.git.an.length ? <TrendChart data={x.monthly} unit="commits" height={220} /> : <p className="rd-empty">Repositories are linked but none has analysed commit history yet.</p>}
            <div className="rd-table-wrap"><table className="rd-table">
              <thead><tr><th scope="col">Repository</th><th scope="col">Language</th><th scope="col" className="n">Stars</th><th scope="col" className="n">Commits 90d</th><th scope="col">Last push</th><th scope="col">Momentum</th></tr></thead>
              <tbody>{x.repos.map((r) => <tr key={r.full_name}><td><a href={`/app/repo/${r.full_name}`}>{r.full_name}</a>{r.description && <small className="rd-sub rd-block">{r.description}</small>}</td><td>{r.language || "—"}</td><td className="n">{num(r.stars)}</td><td className="n">{r.analysis ? num(r.analysis.windows["90d"]!.commits) : "—"}</td><td className="mono">{day(r.pushed_at)}</td><td><Meter v={r.momentum.score} label={`Momentum ${r.full_name}`} /></td></tr>)}</tbody>
            </table></div>
          </Panel>}
          {x.rels.length > 0 && <Panel id="relationships" title="Ecosystem relationships" sub="Evidence-cited links from the intelligence graph." foot={<a href="/app/graph">Open in graph →</a>}>
            <ul className="rd-rels">{x.rels.map((r, i) => <li key={i}>{r.other ? <Link to="/app/$" params={{ _splat: `project/${r.other.id}` }} className="rd-rel-p"><Avatar name={r.other.name} logo={r.other.logo} size={32} /><b>{r.other.name}</b></Link> : <b>{r.a === p.id ? r.b : r.a}</b>}<Chip tone="blue">{r.kind.replace(/_/g, " ")}</Chip><p>{r.evidence} <a href={r.url} target="_blank" rel="noopener noreferrer">source</a></p></li>)}</ul>
          </Panel>}
          {x.news.length > 0 && <Panel id="news" title="News mentions" sub="Indexed items that name this project.">
            <ul className="rd-news">{x.news.map((n) => <li key={n.url}><time>{day(n.published)}</time><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}</a><Chip tone="quiet">{n.kind}</Chip></li>)}</ul>
          </Panel>}
          <Panel id="sources" title="Sources & evidence" sub="Directories this record was merged from, and the status of every published link.">
            <ul className="rd-sources">{p.sources.map((s) => <li key={s.url}><div><b>{s.name}</b><span>{s.kind}</span></div><a href={s.url} target="_blank" rel="noopener noreferrer">{s.url.replace(/^https?:\/\//, "")}</a><time>Fetched {day(s.fetched_at)}</time></li>)}</ul>
            <div className="rd-table-wrap"><table className="rd-table"><thead><tr><th scope="col">Link</th><th scope="col">Type</th><th scope="col">Published by</th><th scope="col">Status</th></tr></thead>
              <tbody>{p.links.map((l) => <tr key={l.url}><td><a href={l.url} target="_blank" rel="noopener noreferrer">{l.url.replace(/^https?:\/\//, "")}</a></td><td>{l.type}</td><td>{l.source || "—"}</td><td><Chip tone={l.status === "reachable" ? "good" : "quiet"}>{(l.status || "unknown").replace(/_/g, " ")}</Chip></td></tr>)}</tbody></table></div>
          </Panel>
          {(x.peers.length > 0 || spot) && <Panel id="related" title="Related" sub={x.cat ? `Research about ${p.name}, and other projects in ${x.cat}.` : `Research about ${p.name}.`}>
            {spot && <Link to="/app/$" params={{ _splat: `research/${spot.id}` }} className="rd-relart"><Chip tone="brand">Spotlight</Chip><b>{spot.title}</b><span>{spot.desc}</span></Link>}
            {x.peers.length > 0 && <ul className="rd-peers">{x.peers.map((q) => <li key={q.id}><Link to="/app/$" params={{ _splat: `project/${q.id}` }}><Avatar name={q.name} logo={q.logo} size={36} /><span><b>{q.name}</b><small>{q.tagline?.text || q.descriptions[0]?.text || ""}</small></span></Link></li>)}</ul>}
          </Panel>}
        </div>
      </div>
    </main>
  );
}
