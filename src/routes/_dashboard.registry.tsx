import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { loadRegistryData, STAGE_LABEL, VERIF, type Gh, type Project } from "@/components/dashboard/registry-data";
import { LogoImage } from '@/components/LogoImage';
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });
/** Project ids that have a published Showcase article, so the card's Showcase icon only links when one exists. */
const spotQuery = queryOptions({
  queryKey: ["spotlight-ids"],
  queryFn: async () => {
    const r = await fetch("/canton/research/spotlights.json");
    if (!r.ok) throw new Error("Could not load showcases.");
    const j = (await r.json()) as Array<{ pid?: string; id: string }>;
    return new Set(j.map((x) => x.pid || x.id.replace(/^spotlight-/, "")));
  },
  staleTime: 60 * 60_000,
});
type S = { q?: string | undefined; src?: string | undefined; role?: string | undefined; util?: string | undefined; tag?: string | undefined; stage?: string | undefined; sort?: string | undefined };
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

const T = "Project Registry — Canton Signals";
const D = "Every Canton ecosystem project in one record, merged from the official directory, the independent Canton Wiki and CCTools.";
/** Schema.org Dataset so AI engines read the Registry as a queryable dataset, not plain text. */
const DATASET = {
  "@context": "https://schema.org", "@type": "Dataset", name: "Canton Project Registry", url: "https://canton.w3ai.io/registry",
  description: "Open directory of 765 Canton Network ecosystem projects, merged from the official Canton directory, the Canton Wiki and CCTools, with linked public sources and GitHub activity.",
  keywords: ["Canton Network", "Canton ecosystem projects", "Canton project directory", "Daml", "tokenization", "RWA"],
  isAccessibleForFree: true, license: "https://canton.w3ai.io/disclaimer",
  creator: { "@type": "Organization", name: "Canton Signals", url: "https://canton.w3ai.io/" },
  publisher: { "@type": "Organization", name: "Infiniti Markets LLC" },
  distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: "https://canton.w3ai.io/api" }],
};
export const Route = createFileRoute("/_dashboard/registry")({
  validateSearch: (s: Record<string, unknown>): S => {
    const o: S = {};
    for (const k of ["q", "src", "role", "util", "tag", "stage", "sort"] as const) { const v = str(s[k]); if (v) o[k] = v; }
    return o;
  },
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }, { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" }], links: [{ rel: "canonical", href: "https://canton.w3ai.io/registry" }], scripts: [{ type: "application/ld+json", children: JSON.stringify(DATASET) }] }),
  ssr: false,
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(spotQuery);
    return context.queryClient.ensureQueryData(regQuery);
  },
  component: RegistryPage,
  errorComponent: ({ error }) => <main><h1>Project Registry</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the registry."}</p></main>,
});

const num = (n: number) => n.toLocaleString("en-US");
const hostOf = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
/** Exactly the tags a card displays: the AI card tags, else roles + utilities, else the first category. */
const cardTags = (p: Project) => {
  if (p.card) return p.card.tags;
  const t = [...p.roles.filter((r) => !r.startsWith("Apps (")), ...p.utilities].slice(0, 3);
  return t.length ? t : p.categories[0] ? [p.categories[0]] : [];
};

function Logo({ p }: { p: Project }) {
  const [bad, setBad] = useState(false);
  return p.logo && !bad ? <LogoImage className="logo" src={p.logo} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="logo ph">{p.name[0]}</span>;
}
/** Opens the shared Agent focused on this project (same message the static dashboard posts). */
function analyse(p: Project, g: Gh) {
  const site = p.website || p.links.find((l) => l.type === "website")?.url || "";
  window.postMessage({ type: "ci:analyse", project: { id: p.id, name: p.name, website: site, category: [...(p.categories || []), ...(p.roles || [])].slice(0, 3).join(", "), summary: (p.tagline?.text || p.descriptions[0]?.text || "").slice(0, 600), git: g.repos, logo: p.logo || "", stage: STAGE_LABEL[p.adoption?.stage as keyof typeof STAGE_LABEL] || "", links: p.links.filter((l) => l.url).slice(0, 12) } }, window.location.origin);
}

function RegistryPage() {
  const data = useSuspenseQuery(regQuery).data;
  // Showcase availability supplements the cards; it must not suspend the directory.
  const spots = useQuery(spotQuery).data;
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/registry" });
  const set = (k: keyof S, v: string) => navigate({ search: (prev: S) => ({ ...prev, [k]: v || undefined }), replace: true });
  const [n, setN] = useState(60);
  const [viewMode, setView] = useState<"grid" | "list">(() => (typeof localStorage !== "undefined" && localStorage.getItem("ci-regview") === "list" ? "list" : "grid"));
  const [flipped, setFlipped] = useState<string | null>(null);
  const sort = s.sort || "name";
  const zero: Gh = { repos: 0, score: null };
  const gh = (id: string) => data.gh[id] ?? zero;

  const utils = useMemo(() => [...new Set(data.projects.flatMap((p) => p.utilities))].sort(), [data]);
  const [focusF, setFocusF] = useState("");
  const roles = useMemo(() => [...new Set(data.projects.flatMap((p) => p.roles))].sort(), [data]);
  const allTags = useMemo(() => {
    const n = new Map<string, number>();
    for (const p of data.projects) for (const t of cardTags(p)) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
  }, [data]);
  const rows = useMemo(() => {
    const ql = (s.q || "").toLowerCase();
    const r = data.projects.filter((p) => (!s.src || p.verification === s.src) && (!s.role || p.roles.includes(s.role)) && (!s.util || p.utilities.includes(s.util)) && (!s.tag || cardTags(p).includes(s.tag)) && (!focusF || p.focus === focusF) && (!s.stage || p.adoption.stage === s.stage) &&
      (!ql || `${p.name} ${p.tagline?.text || ""} ${p.descriptions.map((d) => d.text).join(" ")} ${p.facts["Legal Name"]?.value || ""} ${(p.aliases || []).map((a) => a.name).join(" ")}`.toLowerCase().includes(ql)));
    const sorts: Record<string, (a: Project, b: Project) => number> = {
      name: (a, b) => a.name.localeCompare(b.name), complete: (a, b) => b.completeness - a.completeness,
      stage: (a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions,
      gh: (a, b) => (gh(b.id).score ?? -1) - (gh(a.id).score ?? -1), rel: (a, b) => b.relationship_count - a.relationship_count,
    };
    return r.sort(sorts[sort] ?? sorts["name"]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, s.q, s.src, s.role, s.util, s.tag, s.stage, sort, focusF]);

  const switchView = (v: "grid" | "list") => { setView(v); localStorage.setItem("ci-regview", v); };
  const tags = (p: Project) => [...p.roles.filter((r) => !r.startsWith("Apps (")), ...p.utilities].slice(0, 3);
  const more = rows.length > n && <div className="reg-more"><button className="more" onClick={() => setN(n + 60)}>Show {Math.min(60, rows.length - n)} more</button></div>;
  const AnalyseBtn = ({ p }: { p: Project }) => <button className="pc-analyse" type="button" aria-label={`Ask the Agent about ${p.name}`} title={`Ask the Agent about ${p.name}`} onClick={(e) => { e.stopPropagation(); analyse(p, gh(p.id)); }}>Agent</button>;
  /** Card control strip: MindMap, GitHub, Showcase, then the flip control at the right end. */
  const CornerIcons = ({ p, ghUrl, onFlip }: { p: Project; ghUrl: string | undefined; onFlip: () => void }) => {
    const hasSpot = spots?.has(p.id) ?? false;
    const stop = (e: React.SyntheticEvent) => e.stopPropagation();
    return (
      <div className="pc-icons">
        <Link className="pc-icon" to="/$" params={{ _splat: "graph" }} search={{ focus: p.id }} aria-label={`${p.name} on the ecosystem MindMap`} title={`See ${p.name} on the ecosystem MindMap`} onClick={stop}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" /><path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" /><path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" /><path d="M17.599 6.5a3 3 0 0 0 .399-1.375" /><path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" /><path d="M3.477 10.896a4 4 0 0 1 .585-.396" /><path d="M19.938 10.5a4 4 0 0 1 .585.396" /><path d="M6 18a4 4 0 0 1-1.967-.516" /><path d="M19.967 17.484A4 4 0 0 1 18 18" /></svg>
        </Link>
        {ghUrl
          ? <a className="pc-icon" href={ghUrl} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on GitHub`} title={`Open ${p.name}'s GitHub`} onClick={stop}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.56A10.52 10.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" /></svg>
            </a>
          : <span className="pc-icon off" aria-label={`No GitHub linked for ${p.name}`} title={`${p.name} has no GitHub linked yet`}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.56A10.52 10.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" /></svg>
            </span>}
        {hasSpot
          ? <Link className="pc-icon" to="/$" params={{ _splat: `research/spotlight-${p.id}` }} aria-label={`${p.name} Showcase`} title={`Read the ${p.name} Showcase`} onClick={stop}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l2.9 6.26 6.6 1.04-4.75 4.4 1.2 6.55L12 17l-5.95 3.25 1.2-6.55L2.5 9.3l6.6-1.04z" /></svg>
            </Link>
          : <span className="pc-icon off" aria-label={`No Showcase for ${p.name} yet`} title={`${p.name} has no Showcase article yet`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l2.9 6.26 6.6 1.04-4.75 4.4 1.2 6.55L12 17l-5.95 3.25 1.2-6.55L2.5 9.3l6.6-1.04z" /></svg>
            </span>}
        <button type="button" className="pc-flip" aria-label={`Flip the ${p.name} card`} title={flipped === p.id ? "Show the summary" : "Show the details"} onClick={(e) => { stop(e); onFlip(); }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
        </button>
      </div>
    );
  };
  /** Card header: control icons on their own line, then the logo with the name beside it. */
  const TopRow = ({ p, ghUrl, onFlip }: { p: Project; ghUrl: string | undefined; onFlip: () => void }) => (
    <div className="pc-head">
      <div className="pc-top">
        <Logo p={p} />
        <div className="pc-id">
          <b>{p.name}</b>
          {p.focus && <button type="button" className="pc-util" aria-pressed={focusF === p.focus} title={`${p.name} focuses on ${p.focus}. Click to show only ${p.focus} projects; click again to clear.`} onClick={(e) => { e.stopPropagation(); setN(60); setFocusF(focusF === p.focus ? "" : p.focus!); }}>{p.focus}</button>}
        </div>
      </div>
      <CornerIcons p={p} ghUrl={ghUrl} onFlip={onFlip} />
    </div>
  );

  return (
    <main>
      <PageHeader as="header" className="page-head-inset" eyebrow="Master ecosystem database" primary="Project Registry." secondary="Canonical ecosystem directory." lede="One canonical record per project, merged from the official directory, the independent Canton Wiki and CCTools. Records merge only on identical names, or same website domain plus a name prefix; everything else stays separate and is linked in the graph." />
      <div className="tools reg-tools">
        <div className="reg-search">
          <Input type="search" placeholder="Search name, description, legal entity…" value={s.q || ""} onChange={(e) => { setN(60); set("q", e.target.value); }} />
          <div className="vswitch" role="group" aria-label="Layout">
            <button type="button" className={viewMode === "list" ? "on" : ""} aria-label="List view" title="List view" onClick={() => switchView("list")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg></button>
            <button type="button" className={viewMode === "grid" ? "on" : ""} aria-label="Grid view" title="Grid view" onClick={() => switchView("grid")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg></button>
          </div>
        </div>
        <div className="reg-filters">
          <KitSelect aria-label="Filter by source" value={s.src || ""} onChange={(e) => set("src", e.target.value)}><option value="">All sources</option>{Object.entries(VERIF).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</KitSelect>
          <KitSelect aria-label="Filter by role" value={s.role || ""} onChange={(e) => set("role", e.target.value)}><option value="">All roles</option>{roles.map((r) => <option key={r}>{r}</option>)}</KitSelect>
          <KitSelect aria-label="Filter by utility" value={s.util || ""} onChange={(e) => set("util", e.target.value)}><option value="">All utilities</option>{utils.map((r) => <option key={r}>{r}</option>)}</KitSelect>
          <KitSelect aria-label="Filter by tag" value={s.tag || ""} onChange={(e) => { setN(60); set("tag", e.target.value); }}><option value="">All tags</option>{allTags.map((t) => <option key={t}>{t}</option>)}</KitSelect>
          <KitSelect aria-label="Filter by adoption stage" value={s.stage || ""} onChange={(e) => set("stage", e.target.value)}><option value="">Any adoption stage</option>{data.stages.map((x) => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}</KitSelect>
          <KitSelect aria-label="Sort projects" value={sort} onChange={(e) => set("sort", e.target.value === "name" ? "" : e.target.value)}>{[["name", "Sort: name"], ["complete", "Sort: record completeness"], ["stage", "Sort: adoption stage"], ["gh", "Sort: momentum"], ["rel", "Sort: relationships"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</KitSelect>
        </div>
      </div>
      {viewMode === "grid" ? (
        <div className="reg-grid">
          <div className="reg-count">{num(rows.length)} of {num(data.projects.length)} projects</div>
          <div className="pgrid">
            {rows.slice(0, n).map((p, i) => {
              const g = gh(p.id);
              const site = p.website || p.links.find((l) => l.type === "website")?.url;
              const ghUrl = p.links.find((l) => l.type === "github")?.url;
              const flip = () => setFlipped(flipped === p.id ? null : p.id);
              return (
                <div key={p.id} className={`pcard${flipped === p.id ? " flipped" : ""}`} tabIndex={0} role="button" aria-label={`${p.name} — show details`} style={{ "--i": Math.min(i, 24) } as React.CSSProperties}
                  onClick={(e) => { if ((e.target as HTMLElement).closest("a,button")) return; flip(); }}
                  onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); flip(); } }}>
                  <div className="pc-inner">
                    <div className="pc-face pc-front">
                      <TopRow p={p} ghUrl={ghUrl} onFlip={flip} />
                      <p className="pc-desc">{p.card?.blurb || p.tagline?.text || p.descriptions[0]?.text || "No description in the source directories."}</p>
                      <div className="pc-tags">{cardTags(p).length ? cardTags(p).map((t) => <span key={t} className="pill">{t}</span>) : <span className="na">none tagged</span>}</div>
                      <div className="pc-actions"><Link className="pc-open" to="/$" params={{ _splat: `project/${p.id}` }}>Open project →</Link><AnalyseBtn p={p} /></div>
                    </div>
                    <div className="pc-face pc-back">
                      <TopRow p={p} ghUrl={ghUrl} onFlip={flip} />
                      <div className="pc-more">
                        <div><span>Adoption</span><b>{STAGE_LABEL[p.adoption.stage]}{p.adoption.news_mentions ? ` · ${p.adoption.news_mentions} news` : ""}</b></div>
                        <div><span>Public code</span><b>{g.repos ? `${g.score != null ? g.score.toFixed(1) : "—"} · ${g.repos} repos` : "none linked"}</b></div>
                        <div><span>Company URL</span><b>{site ? <a className="pc-url" href={site} target="_blank" rel="noopener noreferrer">{hostOf(site)}</a> : "none"}</b></div>
                        <div><span>GitHub URL</span><b>{ghUrl ? <a className="pc-url" href={ghUrl} target="_blank" rel="noopener noreferrer">{ghUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "")}</a> : "none"}</b></div>
                      </div>
                      <div className="pc-actions"><Link className="pc-open" to="/$" params={{ _splat: `project/${p.id}` }}>Open project →</Link><AnalyseBtn p={p} /></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {more}
        </div>
      ) : (
        <div className="card reg-list">
          <div className="scroll"><table><tbody>
            <tr><th>Project <span style={{ textTransform: "none", letterSpacing: 0 }}>· {num(rows.length)} of {num(data.projects.length)}</span></th><th>Roles &amp; utilities</th><th>Listed by</th><th>Adoption evidence</th><th className="n">Public code</th><th className="n">Record</th></tr>
            {rows.slice(0, n).map((p) => {
              const g = gh(p.id), v = VERIF[p.verification] ?? ["", ""];
              return (
                <tr key={p.id} className="row" onClick={() => navigate({ to: "/$", params: { _splat: `project/${p.id}` } })}>
                  <td><div className="namecell"><Logo p={p} /><div><b style={{ fontWeight: 600 }}>{p.name}</b><small>{p.tagline?.text || p.descriptions[0]?.text || ""}</small></div></div></td>
                  <td>{tags(p).length ? tags(p).map((t) => <span key={t} className="pill">{t} </span>) : p.categories[0] ? <span className="pill">{p.categories[0]}</span> : <span className="na">none tagged</span>}</td>
                  <td><i className={`dot ${v[1]}`} /> {v[0]}</td>
                  <td>{STAGE_LABEL[p.adoption.stage]}{p.adoption.news_mentions ? <span className="src"> · {p.adoption.news_mentions} news</span> : null}</td>
                  <td className="n">{g.repos ? <>{g.score != null ? g.score.toFixed(1) : "—"} <span className="src">· {g.repos} repos</span></> : <span className="na">none linked</span>}</td>
                  <td className="n" title={`${p.completeness}% of ${data.schemaFields} tracked schema fields have a sourced value`}>{p.completeness}%</td>
                </tr>
              );
            })}
          </tbody></table></div>
          {more}
        </div>
      )}
    </main>
  );
}
