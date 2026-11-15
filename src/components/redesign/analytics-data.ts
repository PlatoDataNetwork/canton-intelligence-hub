/* Pure ports of the static dashboard's GitHub / analysis computations (public/canton/app.js).
   Same thresholds, windows and orderings; presentation only consumes the results. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Github, Registry, Proj } from "./data";

export type XRepo = any; // full github.json repository record
export const PERIODS: [string, string][] = [["7d", "7D"], ["30d", "30D"], ["90d", "90D"], ["365d", "1Y"], ["all", "All"]];
export const COMP_LABEL: Record<string, string> = { activity: "Development activity", contributors: "Contributor breadth & retention", releases: "Release consistency", responsiveness: "Issue & PR responsiveness", process: "Engineering process", docs_integration: "Docs & ecosystem integration" };
export const LINK_STATUS: Record<string, [string, string, string]> = {
  reachable: ["Reachable", "good", "The URL answered when checked"],
  blocked: ["Refuses bots", "warn", "The site returned 401/403/429 to an automated request. This says nothing about whether the link works in a browser."],
  broken: ["Broken", "bad", "The URL returned 404/410 or the domain did not resolve"],
  error: ["Check failed", "warn", "Timeout, TLS error or 5xx during the check"],
  published_by_source_not_checked: ["Not checked", "", "Published by the source directory. Social platforms answer automated requests with login walls, so the link is not machine-checked."],
};
export const REL_KIND: Record<string, string> = { same_legal_entity: "Same legal entity", shares_domain: "Shares website domain", mentioned_in_profile: "Mentioned in profile", co_announced: "Named together in news" };

const an = (rs: XRepo[]) => rs.filter((r) => r.analysis);
const DAY = 864e5;

/** Same as app.js series(): monthly for 1Y/All (last 12/36 months), daily otherwise. */
export function series(G: Github, repos: XRepo[], period: string) {
  const out: { label: string; v: number; tick: string }[] = [];
  if (period === "all" || period === "365d") {
    const n = period === "all" ? 36 : 12;
    for (let i = 36 - n; i < 36; i++) { let v = 0, label = ""; repos.forEach((r) => { const m = r.analysis.monthly[i]; v += m.commits; label = m.m; }); out.push({ label, v, tick: label.slice(2) }); }
    return out;
  }
  const n = ({ "7d": 7, "30d": 30, "90d": 90 } as Record<string, number>)[period]!, end = (G as any).generated_at * 1000;
  for (let i = 371 - n; i < 371; i++) { let v = 0; repos.forEach((r) => (v += r.analysis.daily_371[i])); const d = new Date(end - (370 - i) * DAY).toISOString().slice(0, 10); out.push({ label: d, v, tick: d.slice(5) }); }
  return out;
}

export function heatDays(G: Github, daily: number[]) {
  const end = (G as any).generated_at * 1000;
  return { pad: new Date(end - 370 * DAY).getUTCDay(), max: Math.max(1, ...daily), days: daily.map((v, i) => ({ d: new Date(end - (370 - i) * DAY).toISOString().slice(0, 10), v })) };
}

export function githubModel(G: Github, P: Record<string, Proj>, scope: string, per: string) {
  const scopeRepos = (G.repos as XRepo[]).filter((r) => scope === "all" || r.seed || r.canton_reference), a = an(scopeRepos);
  const tot = a.reduce((s, r) => s + r.analysis.windows[per].commits, 0), act = a.filter((r) => r.analysis.windows[per].commits > 0);
  const byProj: Record<string, XRepo[]> = {}; a.forEach((r) => (r.projects.length ? r.projects : ["~" + r.org]).forEach((k: string) => (byProj[k] ||= []).push(r)));
  const board = Object.entries(byProj).map(([k, rs]) => ({ k, label: k[0] === "~" ? k.slice(1) + " (organisation)" : P[k]?.name || k, href: k[0] === "~" ? undefined : "/app/project/" + k, v: rs.reduce((s, r) => s + r.analysis.windows[per].commits, 0), n: rs.length })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 15);
  const langs: Record<string, number> = {}; a.forEach((r) => Object.entries(r.analysis.tree?.languages_by_file_count || {}).forEach(([l, n]) => (langs[l] = (langs[l] || 0) + (n as number))));
  const tags = a.flatMap((r) => r.analysis.tags.recent.map((t: any) => ({ ...t, repo: r.full_name }))).sort((x: any, y: any) => y.date.localeCompare(x.date)).slice(0, 14);
  const dormant = a.filter((r) => (r.state === "dormant" || r.state === "slowing") && r.analysis.commits_total - r.analysis.commits_bot >= 20).sort((x, y) => y.idle_days - x.idle_days).slice(0, 12);
  const alerts = a.filter((r) => !r.archived).map((r) => { const c = r.analysis.windows["90d"].commits, p = r.analysis.commits_prev_90d; return { r, c, p, d: p ? (c - p) / p : null }; })
    .filter((x) => (x.p >= 15 && (x.d as number) <= -0.6) || (x.c >= 30 && (x.p === 0 || (x.d as number) >= 1))).sort((x, y) => Math.abs(y.c - y.p) - Math.abs(x.c - x.p)).slice(0, 12);
  const daily = Array(371).fill(0) as number[]; a.forEach((r) => r.analysis.daily_371.forEach((v: number, i: number) => (daily[i] = (daily[i] ?? 0) + v)));
  const idx: Record<string, string[]> = {}, shared: Record<string, number> = {};
  a.forEach((r) => r.analysis.contributors.filter((c: any) => c.commits_365d > 0).forEach((c: any) => (idx[c.id] ||= []).push(r.full_name)));
  Object.values(idx).forEach((rs) => { for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const k = [rs[i], rs[j]].sort().join(" ↔ "); shared[k] = (shared[k] || 0) + 1; } });
  const pairs = Object.entries(shared).sort((x, y) => y[1] - x[1]).slice(0, 12);
  const pend = Object.entries(G.orgs as Record<string, any>).filter(([, o]) => o.status !== "ok");
  const prAn = a.filter((r) => r.activity && r.activity.prs_opened_90d != null).sort((x, y) => y.activity.prs_opened_90d - x.activity.prs_opened_90d).slice(0, 20);
  return { scopeRepos, an: a, tot, act, board, langs: Object.entries(langs).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([label, v]) => ({ label, v })), tags, dormant, alerts, daily, pairs, pend, prAn, tagsYear: a.reduce((s, r) => s + r.analysis.tags.last_365d, 0), scored: a.filter((r) => r.momentum.score != null).length, series: series(G, a, per) };
}

export const SORTS: Record<string, (a: XRepo, b: XRepo, per: string) => number> = {
  score: (a, b) => (b.momentum.score ?? -1) - (a.momentum.score ?? -1),
  commits: (a, b, per) => (b.analysis?.windows[per].commits ?? -1) - (a.analysis?.windows[per].commits ?? -1),
  stars: (a, b) => (b.stars || 0) - (a.stars || 0),
  recent: (a, b) => (b.analysis?.last_human_commit || "").localeCompare(a.analysis?.last_human_commit || ""),
};
export const sortRepos = (rs: XRepo[], k: string, per: string) => rs.slice().sort((a, b) => (Number(!!b.analysis) - Number(!!a.analysis)) || SORTS[k]!(a, b, per));

/** Same rules as app.js divergence(). */
export function divergenceRows(R: Registry, repoBy: Record<string, XRepo[]>) {
  const now = (R as any).generated_at * 1000, d180 = 180 * DAY;
  return R.projects.map((p: any) => {
    const a = an(repoBy[p.id] || []), sum = (k: string) => a.reduce((s, r) => s + r.analysis.windows[k].commits, 0);
    const g = { n: a.length, c90: sum("90d"), prev90: a.reduce((s, r) => s + r.analysis.commits_prev_90d, 0) };
    let recent = 0, prior = 0;
    (p.news || []).forEach((i: number) => { const t = Date.parse(R.news[i]?.published || ""); if (!t) return; if (now - t <= d180) recent++; else if (now - t <= 2 * d180) prior++; });
    const dev = g.n ? (g.c90 || g.prev90 ? (g.c90 - g.prev90) / Math.max(g.c90, g.prev90) : 0) : null;
    const att = recent || prior ? (recent - prior) / Math.max(recent, prior) : null;
    let sig: [string, "warn" | "blue" | "quiet", string] | null = null;
    if (dev != null && recent >= 2 && (att as number) > 0 && dev <= -0.4 && g.prev90 >= 15) sig = ["Announcements up, engineering down", "warn", "up-down"];
    else if (dev != null && g.c90 >= 40 && dev >= 0 && recent === 0) sig = ["Engineering strong, no recent announcements", "blue", "quiet-build"];
    else if (dev == null && recent >= 3) sig = ["Announcements, no public code linked", "quiet", "no-code"];
    return { p: p as Proj, g, recent, prior, dev, att, sig };
  }).filter((x) => x.sig).sort((a, b) => (b.recent + b.g.c90 / 40) - (a.recent + a.g.c90 / 40));
}

/** Same node selection as app.js graph(): ≤26 neighbours, ≤10 repos, ≤8 attributes. */
export function graphModel(R: Registry, P: Record<string, Proj>, repoBy: Record<string, XRepo[]>, focus: string | undefined) {
  const id = focus && P[focus] ? focus : "digital-asset", p = P[id] || R.projects[0]!;
  const rel = R.relationships.filter((e) => e.a === p.id || e.b === p.id);
  const neigh: Record<string, typeof rel> = {}; rel.forEach((e) => { const o = e.a === p.id ? e.b : e.a; (neigh[o] ||= []).push(e); });
  const projs = Object.keys(neigh).sort((a, b) => neigh[b]!.length - neigh[a]!.length).slice(0, 26);
  const repos = an(repoBy[p.id] || []).sort((a, b) => b.analysis.windows["365d"].commits - a.analysis.windows["365d"].commits).slice(0, 10);
  const attrs = [...p.roles.filter((r) => !r.startsWith("Apps (")).map((r) => ["role", r]), ...p.utilities.map((u) => ["util", u])].slice(0, 8);
  const nodes = [
    ...projs.map((o) => ({ t: "p" as const, id: o, label: P[o]?.name || o, n: neigh[o]!.length, kinds: [...new Set(neigh[o]!.map((e) => REL_KIND[e.kind] || e.kind))] })),
    ...repos.map((r) => ({ t: "r" as const, id: r.full_name as string, label: r.name as string, n: 1, kinds: [] as string[] })),
    ...attrs.map(([k, v]) => ({ t: "a" as const, id: `${k}:${v}`, k: k!, label: v!, n: 1, kinds: [] as string[] })),
  ];
  return { p, rel, neigh, nodes, total: Object.keys(neigh).length };
}
