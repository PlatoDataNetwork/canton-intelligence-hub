import { useEffect, useState } from "react";
import { heldConstituents, useLiveCip } from "@/cip-protocol/useLiveCip";
import { watchFeedItems } from "@/lib/feed-refresh";

/** Live figures read from the same snapshots the site pages use, so deck numbers never go stale. */
export type DeckStats = { projects: number; links: number; devs: number; repos: number; commits: number; showcases: number; research: number; whitepapers: number; ghProjects: number; tracked: number; accounts: number; commitsAll: number; subSectors: number; news: number; researchAnalyzed: number;
  categories: [string, number][]; stages: Record<string, number>; utilities: string[]; roles: string[]; matrix: Record<string, Record<string, number>>; utilTotals: Record<string, number>; roleTotals: Record<string, number>; papers: string[] };
type P = { categories?: string[]; utilities?: string[]; roles?: string[]; adoption?: { stage?: string } };
const count = (xs: string[]) => { const m: Record<string, number> = {}; xs.forEach((x) => { m[x] = (m[x] ?? 0) + 1; }); return m; };
const RESEARCH = ["core-2026", "editorial-2026", "library-2026", "rwa-2026", "validators-2026", "deepdives-2026"];

export function useDeckStats() {
  const [s, setS] = useState<DeckStats | null>(null);
  useEffect(() => {
    const j = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([j("/canton/data/registry.json"), j("/canton/data/developers-summary.json"), j("/canton/research/spotlights.json?v=2"), j("/canton/data/registry-gh.json"), j("/canton/data/whitepaper-library.json"), ...RESEARCH.map((r) => j(`/canton/research/${r}.json`))])
      .then(([reg, dev, spot, gh, wp, ...res]) => setS({
        projects: reg?.projects?.length ?? 0, links: reg?.relationships?.length ?? 0,
        devs: dev?.developers ?? 0, repos: dev?.repos ?? 0, commits: dev?.commits_365d ?? 0, tracked: dev?.tracked_repos ?? 0, accounts: dev?.accounts ?? 0, commitsAll: dev?.commits_all ?? 0,
        subSectors: new Set((reg?.projects ?? []).flatMap((p: { categories?: string[] }) => p.categories ?? [])).size,
        news: reg?.news?.length ?? 0,
        showcases: Array.isArray(spot) ? spot.length : 0, ghProjects: gh?.gh ? Object.keys(gh.gh).length : 0,
        whitepapers: Array.isArray(wp?.items) ? wp.items.length : 0,
        papers: Array.isArray(wp?.items) ? wp.items.slice(0, 6).map((x: { title: string }) => x.title) : [],
        research: res.reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0),
        researchAnalyzed: 0,
        ...shape((reg?.projects ?? []) as P[]),
      })).then(() => {
        setS((p) => p && { ...p, researchAnalyzed: p.research + p.whitepapers });
        // Supplemental live news totals must not hold ready snapshot statistics.
        void j("/api/public/overview-stats").then((live) => {
          if (typeof live?.stats?.news === "number") setS((p) => p && { ...p, news: live.stats.news });
        });
      });
  }, []);
  return s;
}

function shape(ps: P[]) {
  const utilTotals = count(ps.flatMap((p) => p.utilities ?? [])), roleTotals = count(ps.flatMap((p) => p.roles ?? []));
  const utilities = Object.keys(utilTotals).sort((a, b) => (utilTotals[b] ?? 0) - (utilTotals[a] ?? 0));
  const roles = Object.keys(roleTotals).sort((a, b) => (roleTotals[b] ?? 0) - (roleTotals[a] ?? 0));
  const matrix: Record<string, Record<string, number>> = {};
  ps.forEach((p) => (p.utilities ?? []).forEach((u) => (p.roles ?? []).forEach((r) => { (matrix[u] ??= {})[r] = (matrix[u]?.[r] ?? 0) + 1; })));
  const cats = count(ps.flatMap((p) => p.categories ?? []));
  return { utilTotals, roleTotals, utilities, roles, matrix, stages: count(ps.map((p) => p.adoption?.stage ?? "listed")),
    categories: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 12) as [string, number][] };
}
type Sig = { id: string; title: string; host?: string; source_type?: string; published_at?: string };
function useSignals() {
  const [s, setS] = useState<Sig[] | null>(null);
  useEffect(() => {
    return watchFeedItems<Sig>((items) => setS([...items].sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")).slice(0, 6)));
  }, []);
  return s;
}
const Bars = ({ rows }: { rows: [string, number][] }) => { const max = Math.max(1, ...rows.map((r) => r[1])); return (
  <div className="dkl-bars">{rows.map(([l, v]) => <div key={l}><span>{l}</span><i><b style={{ width: `${(v / max) * 100}%` }} /></i><em>{v.toLocaleString("en-US")}</em></div>)}</div>); };
const n = (v?: number) => (v == null ? "—" : v.toLocaleString("en-US"));
export type LiveKind = "cover" | "numbers" | "gap" | "map" | "pulse" | "intel" | "matrix" | "adoption" | "developers" | "showcase" | "index" | "research";

function Shell({ kicker, title, children, sub }: { kicker: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="dkl">
      <div className="dkl-k">CantonSignals · {kicker}</div>
      <h2>{title}</h2>
      {sub && <p className="dkl-sub">{sub}</p>}
      {children}
      <div className="dkl-foot">Live from canton.w3ai.io · {new Date().toUTCString().slice(5, 16)}</div>
    </div>
  );
}
const Grid = ({ items }: { items: [string, string][] }) => (
  <div className="dkl-grid" style={items.length > 8 ? { gridTemplateColumns: "repeat(5,1fr)" } : undefined}>{items.map(([v, l]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
);

export function LiveSlide({ kind, stats }: { kind: LiveKind; stats: DeckStats | null }) {
  const cip = useLiveCip(15_000);
  const s = stats;
  const sig = useSignals();
  if (kind === "cover") return <div className="dkl dkl-cover"><div className="dkl-k">CantonSignals · Open to everyone. Free forever.</div><h2>Canton Signals</h2><p className="dkl-sub">Open network intelligence for the Canton ecosystem: every project, signal and figure linked back to its source.</p>
    <Grid items={[[n(s?.projects), "Projects in the Registry"], [n(s?.tracked), "Repositories tracked"], [n(s?.devs), "Developers identified"], [cip ? cip.currentLevel.toFixed(2) : "—", "CIPX Index level"]]} />
    <div className="dkl-foot">Published by Infiniti Markets LLC · canton.w3ai.io · {new Date().toUTCString().slice(5, 16)}</div></div>;
  if (kind === "gap") return <Shell kicker="The intelligence gap" title="Scattered claims in, sourced facts out" sub="What used to take manual searches across hundreds of company sites now sits in one place.">
    <div className="dkl-rows">{[["Ecosystem tracking", `${n(s?.projects)} projects mapped centrally in the Project Registry`], ["Development verification", `“Code, not claims”: commits tracked across ${n(s?.tracked)} GitHub repositories`], ["News & signals", "Signals gathered from project websites, GitHub and official Canton news, each with its source"], ["Deep analysis", `${n(s?.whitepapers)} white papers, ${n(s?.research)} research articles and an Analyst that answers from the site's own data`]].map(([a, b]) => <div key={a}><strong>{a}</strong><span>{b}</span></div>)}</div>
  </Shell>;
  if (kind === "map") return <Shell kicker="The Map" title="Every project, grouped by what it does" sub={`${n(s?.projects)} Registry projects across ${n(s?.subSectors)} sub sectors, with ${n(s?.links)} mapped relationships. Largest groups:`}>
    <Bars rows={s?.categories ?? []} />
  </Shell>;
  if (kind === "pulse") return <Shell kicker="The Pulse" title="The latest Canton signals" sub={`Signals refresh through the day; ${n(s?.commitsAll)} developer commits tracked behind them.`}>
    <div className="dkl-rows">{(sig ?? []).length ? (sig ?? []).map((x, k) => <div key={k}><strong>{x.published_at ? new Date(x.published_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }) : ""}</strong><span>{x.title}{x.host ? <em> · {x.host}</em> : null}</span></div>) : <div><span>{sig ? "Open the Signal Feed for the latest signals." : "Loading the latest signals…"}</span></div>}</div>
  </Shell>;
  if (kind === "intel") return <Shell kicker="The Intel" title="Research, white papers and an Analyst" sub={`${n(s?.whitepapers)} white papers and ${n(s?.research)} research articles, free to read. The Analyst answers from this library and cites it.`}>
    <div className="dkl-rows">{(s?.papers ?? []).map((t) => <div key={t}><strong>White paper</strong><span>{t}</span></div>)}</div>
  </Shell>;
  if (kind === "matrix") { const us = (s?.utilities ?? []).slice(0, 10), rs = (s?.roles ?? []).slice(0, 7); return <Shell kicker="App matrix" title="What is built, and who runs it" sub="Projects counted by network utility (rows) and Canton role (columns). A project can carry several of each.">
    <table className="dkl-tbl"><thead><tr><th />{rs.map((r) => <th key={r}>{r}</th>)}<th>Total</th></tr></thead><tbody>{us.map((u) => <tr key={u}><th>{u}</th>{rs.map((r) => { const v = s?.matrix[u]?.[r] ?? 0; return <td key={r} style={{ background: `rgba(230,255,106,${Math.min(0.85, v / 60)})`, color: v > 30 ? "#0b0b0b" : undefined }}>{v || ""}</td>; })}<td>{s?.utilTotals[u]}</td></tr>)}</tbody></table>
  </Shell>; }
  if (kind === "adoption") { const st = s?.stages ?? {}; return <Shell kicker="Issuer intelligence" title="Who is live, not just listed" sub="Each project sits at the highest stage for which a source sentence exists. Claims, not verification.">
    <Bars rows={[["Listed", st["listed"] ?? 0], ["Announced", st["announced"] ?? 0], ["Pilot claimed", st["pilot"] ?? 0], ["Production claimed", st["production"] ?? 0], ["Measurable volume", st["measurable"] ?? 0], ["Recurring volume", st["recurring"] ?? 0]]} />
  </Shell>; }
  if (kind === "numbers") return <Shell kicker="By the numbers" title="The Canton Network, mapped today" sub="The same figures shown on the Terminal Overview, read live from the site's current snapshots.">
    <Grid items={[[n(s?.projects), "Projects in Registry"], [n(s?.subSectors), "Sub sectors"], [n(s?.tracked), "Repositories tracked"], [n(s?.devs), "Developers identified"], [n(s?.commitsAll), "Developer commits"], [n(s?.news), "News items indexed"], [n(s?.links), "Relationships mapped"], [n(s?.researchAnalyzed), "Papers & articles indexed"], [n(s?.accounts), "GitHub accounts"], [cip ? String(heldConstituents(cip).length) : "—", "Index constituents"]]} />
  </Shell>;
  if (kind === "developers") return <Shell kicker="Developers" title="Who is building on Canton" sub="A directory of every contributor to Registry-linked GitHub accounts, with profiles built from real commit history.">
    <Grid items={[[n(s?.devs), "Developers"], [n(s?.repos), "Repositories analysed"], [n(s?.commitsAll), "Developer commits"], [n(s?.ghProjects), "Companies with GitHub"]]} />
  </Shell>;
  if (kind === "showcase") return <Shell kicker="Showcase" title="Every company, profiled" sub="Showcase turns the Project Registry into readable company profiles with links, roles, products and network relationships.">
    <Grid items={[[n(s?.showcases), "Company showcases"], [n(s?.projects), "Registry companies"], [n(s?.links), "Relationships"], [n(s?.whitepapers), "White papers indexed"]]} />
  </Shell>;
  if (kind === "index") {
    const held = heldConstituents(cip).sort((a, b) => (b.weight ?? b.target ?? 0) - (a.weight ?? a.target ?? 0)).slice(0, 8);
    return <Shell kicker="CIPX Index" title="Canton Index Protocol, live" sub="50% Canton Coin, 40% screened Registry and partner tokens, 5% Registry-only tokens, 5% small caps. Rebalanced daily at midnight UTC, priced continuously.">
      <div className="dkl-idx"><div><b className="dkl-big">{cip ? cip.currentLevel.toFixed(2) : "—"}</b><span>Index level (base 1,000)</span><span>{cip ? `${heldConstituents(cip).length} constituents` : ""}</span></div>
        <ul>{held.map((c) => { const ch = c.change24h ?? 0; return <li key={c.symbol}><strong>{c.symbol}</strong><em>{(((c.weight ?? c.target ?? 0)) * 100).toFixed(1)}%</em><i className={ch >= 0 ? "up" : "dn"}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}%</i></li>; })}</ul></div>
    </Shell>;
  }
  return <Shell kicker="Research" title="Research for issuers, builders and institutions" sub="Editorial analysis, RWA and validator series, white papers and the core library, all sourced and free to read.">
    <Grid items={[[n(s?.research), "Research articles"], [n(s?.whitepapers), "White papers"], [n(s?.showcases), "Company showcases"], ["35", "Languages"]]} />
  </Shell>;
}
