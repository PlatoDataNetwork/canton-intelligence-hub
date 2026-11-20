import { useEffect, useState } from "react";
import { heldConstituents, useLiveCip } from "@/cip-protocol/useLiveCip";

/** Live figures read from the same snapshots the site pages use, so deck numbers never go stale. */
export type DeckStats = { projects: number; links: number; devs: number; repos: number; commits: number; showcases: number; research: number; whitepapers: number; ghProjects: number; tracked: number; accounts: number; commitsAll: number; subSectors: number; news: number; researchAnalyzed: number };
const RESEARCH = ["core-2026", "editorial-2026", "library-2026", "rwa-2026", "validators-2026", "deepdives-2026"];

export function useDeckStats() {
  const [s, setS] = useState<DeckStats | null>(null);
  useEffect(() => {
    const j = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([j("/canton/data/registry.json"), j("/canton/data/developers-summary.json"), j("/canton/research/spotlights.json?v=2"), j("/canton/data/registry-gh.json"), j("/canton/data/whitepapers.json"), ...RESEARCH.map((r) => j(`/canton/research/${r}.json`))])
      .then(([reg, dev, spot, gh, wp, ...res]) => setS({
        projects: reg?.projects?.length ?? 0, links: reg?.relationships?.length ?? 0,
        devs: dev?.developers ?? 0, repos: dev?.repos ?? 0, commits: dev?.commits_365d ?? 0, tracked: dev?.tracked_repos ?? 0, accounts: dev?.accounts ?? 0, commitsAll: dev?.commits_all ?? 0,
        subSectors: new Set((reg?.projects ?? []).flatMap((p: { categories?: string[] }) => p.categories ?? [])).size,
        news: 3786 + (reg?.news?.length ?? 0),
        showcases: Array.isArray(spot) ? spot.length : 0, ghProjects: gh?.gh ? Object.keys(gh.gh).length : 0,
        whitepapers: Array.isArray(wp?.projects) ? wp.projects.length : 0,
        research: res.reduce((a, x) => a + (Array.isArray(x) ? x.length : 0), 0),
        researchAnalyzed: 0,
      })).then(() => setS((p) => p && { ...p, researchAnalyzed: 812 + p.research }));
  }, []);
  return s;
}

const n = (v?: number) => (v == null ? "—" : v.toLocaleString("en-US"));
export type LiveKind = "numbers" | "developers" | "showcase" | "index" | "research";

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
  if (kind === "numbers") return <Shell kicker="By the numbers" title="The Canton Network, mapped today" sub="The same figures shown on the Terminal Overview, read live from the site's current snapshots.">
    <Grid items={[[n(s?.projects), "Projects in Registry"], [n(s?.subSectors), "Sub sectors"], [n(s?.tracked), "Repositories tracked"], [n(s?.devs), "Developers identified"], [n(s?.commitsAll), "Developer commits"], [n(s?.news), "News items indexed"], [n(s?.links), "Relationships mapped"], [n(s?.researchAnalyzed), "Research papers analyzed"], [n(s?.accounts), "GitHub accounts"], [cip ? String(heldConstituents(cip).length) : "—", "Index constituents"]]} />
  </Shell>;
  if (kind === "developers") return <Shell kicker="Developers" title="Who is building on Canton" sub="A directory of every contributor to Registry-linked GitHub accounts, with profiles built from real commit history.">
    <Grid items={[[n(s?.devs), "Developers"], [n(s?.repos), "Repositories analysed"], [n(s?.commitsAll), "Developer commits"], [n(s?.ghProjects), "Companies with GitHub"]]} />
  </Shell>;
  if (kind === "showcase") return <Shell kicker="Showcase" title="Every company, profiled" sub="Showcase turns the Project Registry into readable company profiles with links, roles, products and network relationships.">
    <Grid items={[[n(s?.showcases), "Company showcases"], [n(s?.projects), "Registry companies"], [n(s?.links), "Relationships"], [n(s?.whitepapers), "White papers indexed"]]} />
  </Shell>;
  if (kind === "index") {
    const held = heldConstituents(cip).sort((a, b) => (b.weight ?? b.target ?? 0) - (a.weight ?? a.target ?? 0)).slice(0, 8);
    return <Shell kicker="CIPX Index" title="Canton Index Protocol, live" sub="50% Canton Coin; the rest split across screened Canton constituents. Rebalanced daily at midnight UTC, priced continuously.">
      <div className="dkl-idx"><div><b className="dkl-big">{cip ? cip.currentLevel.toFixed(2) : "—"}</b><span>Index level (base 1,000)</span><span>{cip ? `${heldConstituents(cip).length} constituents` : ""}</span></div>
        <ul>{held.map((c) => { const ch = c.change24h ?? 0; return <li key={c.symbol}><strong>{c.symbol}</strong><em>{(((c.weight ?? c.target ?? 0)) * 100).toFixed(1)}%</em><i className={ch >= 0 ? "up" : "dn"}>{ch >= 0 ? "+" : ""}{ch.toFixed(2)}%</i></li>; })}</ul></div>
    </Shell>;
  }
  return <Shell kicker="Research" title="Research for issuers, builders and institutions" sub="Editorial analysis, RWA and validator series, white papers and the core library, all sourced and free to read.">
    <Grid items={[[n(s?.researchAnalyzed), "Research papers analyzed"], [n(s?.whitepapers), "White papers"], [n(s?.showcases), "Company showcases"], ["35", "Languages"]]} />
  </Shell>;
}
