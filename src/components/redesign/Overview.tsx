import { useMemo, useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { STAGE_LABEL } from "@/components/dashboard/registry-data";
import { analysed, feedCountLabel, feedCountQuery, monthlyCommits, num, snapshotQuery } from "./data";
import { Chip, ColumnChart, Donut, Kpi, Meter, Panel, RankBars, Seg, Source, TrendChart } from "./kit";
import "./redesign.css";

const SOCIAL = new Set(["x", "linkedin", "discord", "telegram", "youtube", "medium"]);
const day = (s?: unknown) => String(s ?? "").slice(0, 10);

/** Overview dashboard. Every figure is computed exactly as the static dashboard's overview() did. */
export function Overview() {
  const { R, G, docs } = useSuspenseQuery(snapshotQuery).data;
  const { data: feedTotal } = useQuery(feedCountQuery);
  const [comp, setComp] = useState<"util" | "role">("util");
  const [range, setRange] = useState<"12" | "24" | "all">("24");
  const m = useMemo(() => {
    const c = R.coverage.records, util: Record<string, number> = {}, roles: Record<string, number> = {}, st: Record<string, number> = {};
    R.projects.forEach((p) => { p.utilities.forEach((u) => (util[u] = (util[u] || 0) + 1)); p.roles.forEach((u) => (roles[u] = (roles[u] || 0) + 1)); st[p.adoption.stage] = (st[p.adoption.stage] || 0) + 1; });
    const an = analysed(G.repos), scoped = an.filter((r) => r.seed || r.canton_reference);
    const c90 = scoped.reduce((a, r) => a + r.analysis!.windows["90d"]!.commits, 0);
    const prev90 = scoped.reduce((a, r) => a + r.analysis!.commits_prev_90d, 0);
    const socialLinks = R.projects.flatMap((p) => p.links).filter((l) => SOCIAL.has(l.type));
    const ghOwner = (u: string) => (u.match(/github\.com\/([^/?#]+)/i) || [])[1]?.toLowerCase();
    const ghSet = new Set(Object.keys(G.orgs).map((o) => o.toLowerCase())); R.projects.forEach((p) => p.links.forEach((l) => { const o = l.type === "github" && ghOwner(l.url); if (o) ghSet.add(o); }));
    const repoProj = new Set(G.repos.flatMap((r) => r.projects));
    return {
      c, util, roles, st, an, c90, prev90, scoped,
      social: socialLinks.length, socialProjects: R.projects.filter((p) => p.links.some((l) => SOCIAL.has(l.type))).length, socialPlatforms: new Set(socialLinks.map((l) => l.type)).size,
      ghAccounts: ghSet.size, ghProjects: R.projects.filter((p) => p.links.some((l) => l.type === "github") || repoProj.has(p.id)).length,
      official: R.projects.filter((p) => p.sources.some((s) => s.kind === "official directory")).length,
      independent: R.projects.filter((p) => p.sources.some((s) => s.kind === "independent directory")).length,
      top: scoped.filter((r) => r.momentum.score != null).sort((a, b) => (b.momentum.score as number) - (a.momentum.score as number)).slice(0, 8),
      monthly: monthlyCommits(scoped),
    };
  }, [R, G]);
  const series = range === "all" ? m.monthly : m.monthly.slice(-Number(range));
  const delta = m.prev90 ? ((m.c90 - m.prev90) / m.prev90) * 100 : null;
  const f = R.community.forum.stats;
  const caps: [string, "live" | "partial" | "off", string, string][] = [
    ["Project registry", "live", `${num(m.c["canonical_projects"] ?? 0)} canonical records from ${num(m.c["official_extracted"] ?? 0)} official and ${num(m.c["wiki_extracted"] ?? 0)} independent listings`, "registry"],
    ["Project pages", "live", "Multi-angle briefings, website captures, engineering, token markets and evidence", "registry"],
    ["GitHub intelligence", "live", `${num(m.an.length)} repositories analysed; ${num(m.an.filter((r) => (r as { activity?: unknown }).activity).length)} with PR/issue data (API quota-limited)`, "github"],
    ["Website & market intelligence", "partial", "On-demand public metadata, screenshots and verified token markets; provider limits apply", "registry"],
    ["Intelligence graph", "live", `${num(R.relationships.length)} evidence-cited relationships + repository ownership`, "graph"],
    ["Institutional adoption index", "partial", "Evidence ladder from directory text and news; claims are quoted, not verified", "adoption"],
    ["Divergence monitor", "partial", "Engineering vs official-announcement trend. Social engagement not connected", "divergence"],
    ["Community intelligence", "partial", "Canton Forum statistics only. Other platforms need authorised API access", "community"],
    ["Network data (validators, Canton Coin)", "off", "Explorers refuse automated access; no figures shown", "coverage"],
    ["Canton Signal Feed", "live", "Official network news plus rotating discovery across registry companies", "feed"],
  ];
  const capTone = { live: "good", partial: "warn", off: "quiet" } as const, capWord = { live: "Live", partial: "Partial", off: "Not connected" };
  const latest = R.news.slice().sort((a, b) => (b.published || "").localeCompare(a.published || "")).slice(0, 6);
  const compRows = Object.entries(comp === "util" ? m.util : m.roles).sort((a, b) => b[1] - a[1]).map(([label, v]) => ({ label, v, href: `/app/registry?${comp}=${encodeURIComponent(label)}` }));

  return (
    <main className="rd rd-ov">
      <section className="rd-hero" aria-labelledby="ov-title">
        <div className="rd-hero-copy">
          <div className="rd-eyebrow"><span className="rd-live" />Intelligence · Overview</div>
          <h1 id="ov-title" className="notranslate" translate="no">Canton Open Intelligence</h1>
          <p>A sourced view of the Canton Network ecosystem. Public-source observations, with gaps disclosed rather than estimated.</p>
          <div className="rd-fresh"><Source>Registry snapshot · {day(R.generated)}</Source><Source>GitHub snapshot · {day(G.generated)}</Source></div>
        </div>
        <div className="rd-hero-kpis">
          <Kpi size="lg" accent label="Projects in registry" value={num(R.projects.length)} note="Canonical ecosystem records" href="/app/registry" />
          <Kpi size="lg" label="Repositories tracked" value={num(G.repos.length)} note="Public engineering coverage" href="/app/github" />
          <Kpi size="lg" label="Human commits · 90d" value={num(m.c90)} note={<>{delta != null && <Chip tone={delta >= 0 ? "good" : "warn"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}% vs prior 90d</Chip>} Canton-scoped repos</>} />
          <Kpi size="lg" label="Relationships mapped" value={num(R.relationships.length)} note="Evidence-cited connections" href="/app/graph" />
        </div>
      </section>

      <div className="rd-strip" aria-label="Secondary metrics">
        <Kpi size="sm" label="Official listings" value={num(m.official)} href="/app/registry?src=official_only" />
        <Kpi size="sm" label="Independent listings" value={num(m.independent)} href="/app/registry?src=independent_only" />
        <Kpi size="sm" label="Signal stories" value={feedCountLabel(feedTotal)} href="/app/feed" />
        <Kpi size="sm" label="GitHub accounts" value={num(m.ghAccounts)} note={`${num(m.ghProjects)} projects`} href="/app/github" />
        <Kpi size="sm" label="Social links" value={num(m.social)} note={`${num(m.socialProjects)} projects · ${m.socialPlatforms} platforms`} href="/app/community" />
        <Kpi size="sm" label="Research articles" value={num(docs.length)} href="/app/research" />
      </div>

      <div className="rd-grid-main">
        <Panel className="span-2" title="Engineering activity" sub="Human commits per month, summed across Canton-scoped repositories in the GitHub snapshot."
          tools={<Seg label="Timeframe" value={range} onChange={setRange} options={[["12", "12M"], ["24", "24M"], ["all", "All"]]} />}
          foot={<><Source>GitHub commit history · {day(G.generated)}</Source><span>{num(m.scoped.length)} repositories</span></>}>
          <TrendChart data={series} unit="commits" height={280} />
        </Panel>
        <Panel title="Listing verification" sub="Where each canonical record was found. Every project counted once."
          foot={<Source>Registry merge coverage</Source>}>
          <Donut label="Listing verification" center={<><b>{num(R.projects.length)}</b><span>projects</span></>}
            parts={[{ label: "Official + independent", v: m.c["listed_by_both"] ?? 0, href: "/app/registry?src=listed_by_both" }, { label: "Official only", v: m.c["official_only"] ?? 0, href: "/app/registry?src=official_only" }, { label: "Independent only", v: m.c["independent_only"] ?? 0, href: "/app/registry?src=independent_only" }]} />
        </Panel>
      </div>

      <div className="rd-grid-2">
        <Panel title="Ecosystem composition" sub="Tags from the official directory; a project can carry several. Select a bar to filter the registry."
          tools={<Seg label="Composition dimension" value={comp} onChange={setComp} options={[["util", "Utility"], ["role", "Role"]]} />} foot={<Source>Unit · projects</Source>}>
          <RankBars rows={compRows} unit="projects" max={10} />
        </Panel>
        <Panel title="Adoption evidence ladder" sub="Highest stage for which a source sentence exists. Claims, not verification." foot={<><Source>Unit · projects</Source><a href="/app/adoption">Adoption detail →</a></>}>
          <ColumnChart unit="projects" rows={R.stages.map((s) => ({ label: STAGE_LABEL[s] ?? s, v: m.st[s] || 0 }))} height={230} />
        </Panel>
      </div>

      <div className="rd-grid-main">
        <Panel className="span-2" title="Developer momentum leaders" sub="Top scored Canton repositories. Momentum is the existing 0–100 score." foot={<a href="/app/github">All repositories →</a>}>
          <div className="rd-table-wrap"><table className="rd-table">
            <thead><tr><th scope="col">#</th><th scope="col">Repository</th><th scope="col" className="n">Commits 90d</th><th scope="col" className="n">Contributors 90d</th><th scope="col">Momentum</th></tr></thead>
            <tbody>{m.top.map((r, i) => <tr key={r.full_name}><td className="rk">{i + 1}</td><td><a href={`/app/repo/${r.full_name}`}>{r.full_name}</a></td><td className="n">{num(r.analysis!.windows["90d"]!.commits)}</td><td className="n">{num(r.analysis!.windows["90d"]!.contributors)}</td><td><Meter v={r.momentum.score} label={`Momentum ${r.full_name}`} /></td></tr>)}</tbody>
          </table></div>
        </Panel>
        <Panel title="Canton Forum" sub={`forum.canton.network · fetched ${day(R.community.forum.fetched_at)}`} foot={<a href="/app/community">Community detail →</a>}>
          {f ? <div className="rd-mini">{([["Active users · 30d", f["active_users_30_days"]], ["Posts · 30d", f["posts_30_days"]], ["New topics · 30d", f["topics_30_days"]], ["Registered users", f["users_count"]]] as [string, number | undefined][]).map(([l, v]) => <Kpi key={l} size="sm" label={l} value={v != null ? num(v) : "—"} />)}</div> : <p className="rd-empty">Forum statistics endpoint did not answer.</p>}
        </Panel>
      </div>

      <div className="rd-grid-2">
        <Panel title="Latest indexed news" sub="Most recent items in the registry news index." foot={<a href="/app/feed">Open the Signal Feed →</a>}>
          <ul className="rd-news">{latest.map((n) => <li key={n.url}><time>{day(n.published)}</time><a href={n.url} target="_blank" rel="noopener noreferrer">{n.title}</a><Chip tone="quiet">{n.kind}</Chip></li>)}</ul>
        </Panel>
        <Panel title="Sources & coverage" sub="Module availability and source limitations." foot={<a href="/app/coverage">Coverage detail →</a>}>
          <ul className="rd-caps">{caps.map(([n, s, d, r]) => <li key={n}><a href={`/app/${r}`}><b>{n}</b><span>{d}</span></a><Chip tone={capTone[s]}>{capWord[s]}</Chip></li>)}</ul>
        </Panel>
      </div>
    </main>
  );
}
