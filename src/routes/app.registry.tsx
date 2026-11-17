import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { loadRegistryData, STAGE_LABEL, VERIF, type Gh, type Project } from "@/components/dashboard/registry-data";

const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });
type S = { q?: string | undefined; src?: string | undefined; role?: string | undefined; util?: string | undefined; stage?: string | undefined; sort?: string | undefined };
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

const T = "Project Registry — Canton Open Intelligence";
const D = "Every Canton ecosystem project in one record, merged from the official directory and the independent Canton Wiki.";
export const Route = createFileRoute("/app/registry")({
  validateSearch: (s: Record<string, unknown>): S => {
    const o: S = {};
    for (const k of ["q", "src", "role", "util", "stage", "sort"] as const) { const v = str(s[k]); if (v) o[k] = v; }
    return o;
  },
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(regQuery),
  component: RegistryPage,
  errorComponent: ({ error }) => <main><h1>Project Registry</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the registry."}</p></main>,
});

const num = (n: number) => n.toLocaleString("en-US");
const hostOf = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

function Logo({ p }: { p: Project }) {
  const [bad, setBad] = useState(false);
  return p.logo && !bad ? <img className="logo" src={p.logo} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="logo ph">{p.name[0]}</span>;
}
function GitTag({ g }: { g: Gh }) {
  return g.repos
    ? <span className="git-tag on" data-tip={`${g.repos} public repo${g.repos > 1 ? "s" : ""} tracked — see the Git tab on the details page`}><i />Git connected</span>
    : <span className="git-tag" data-tip="No public GitHub repositories are linked to this project yet"><i />No Git data</span>;
}

/** Opens the shared Agent focused on this project (same message the static dashboard posts). */
function analyse(p: Project, g: Gh) {
  const site = p.website || p.links.find((l) => l.type === "website")?.url || "";
  window.postMessage({ type: "ci:analyse", project: { id: p.id, name: p.name, website: site, category: [...(p.categories || []), ...(p.roles || [])].slice(0, 3).join(", "), summary: (p.tagline?.text || p.descriptions[0]?.text || "").slice(0, 600), git: g.repos, logo: p.logo || "", stage: STAGE_LABEL[p.adoption?.stage as keyof typeof STAGE_LABEL] || "", links: p.links.filter((l) => l.url).slice(0, 12) } }, window.location.origin);
}

function RegistryPage() {
  const data = useSuspenseQuery(regQuery).data;
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/app/registry" });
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
  const rows = useMemo(() => {
    const ql = (s.q || "").toLowerCase();
    const r = data.projects.filter((p) => (!s.src || p.verification === s.src) && (!s.role || p.roles.includes(s.role)) && (!s.util || p.utilities.includes(s.util)) && (!focusF || p.focus === focusF) && (!s.stage || p.adoption.stage === s.stage) &&
      (!ql || `${p.name} ${p.tagline?.text || ""} ${p.descriptions.map((d) => d.text).join(" ")} ${p.facts["Legal Name"]?.value || ""} ${(p.aliases || []).map((a) => a.name).join(" ")}`.toLowerCase().includes(ql)));
    const sorts: Record<string, (a: Project, b: Project) => number> = {
      name: (a, b) => a.name.localeCompare(b.name), complete: (a, b) => b.completeness - a.completeness,
      stage: (a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions,
      gh: (a, b) => (gh(b.id).score ?? -1) - (gh(a.id).score ?? -1), rel: (a, b) => b.relationship_count - a.relationship_count,
    };
    return r.sort(sorts[sort] ?? sorts["name"]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, s.q, s.src, s.role, s.util, s.stage, sort, focusF]);

  const switchView = (v: "grid" | "list") => { setView(v); localStorage.setItem("ci-regview", v); };
  const tags = (p: Project) => [...p.roles.filter((r) => !r.startsWith("Apps (")), ...p.utilities].slice(0, 3);
  const more = rows.length > n && <div className="reg-more"><button className="more" onClick={() => setN(n + 60)}>Show {Math.min(60, rows.length - n)} more</button></div>;
  const AnalyseBtn = ({ p }: { p: Project }) => <button className="pc-analyse" type="button" aria-label={`Analyse ${p.name}`} title={`Run a deeper analysis of ${p.name}`} onClick={(e) => { e.stopPropagation(); analyse(p, gh(p.id)); }}><i className="pa-orb" />Analyse</button>;
  /** Explicit flip control, pinned to the upper-right corner of whichever face is showing. */
  const FlipBtn = ({ p, back, onFlip }: { p: Project; back: boolean; onFlip: () => void }) => <button type="button" className="pc-flip" aria-label={`Flip ${p.name} ${back ? "back to summary" : "to details"}`} title={back ? "Show summary" : "Show details"} onClick={(e) => { e.stopPropagation(); onFlip(); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></svg></button>;

  return (
    <main>
      <div className="eyebrow">Master ecosystem database</div>
      <h1>Project Registry</h1>
      <p className="lede">One canonical record per project, merged from the official directory and the independent Canton Wiki. Records merge only on identical names, or same website domain plus a name prefix; everything else stays separate and is linked in the graph.</p>
      <div className="tools reg-tools">
        <div className="reg-search">
          <input type="search" placeholder="Search name, description, legal entity…" value={s.q || ""} onChange={(e) => { setN(60); set("q", e.target.value); }} />
          <div className="vswitch" role="group" aria-label="Layout">
            <button type="button" className={viewMode === "list" ? "on" : ""} aria-label="List view" title="List view" onClick={() => switchView("list")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg></button>
            <button type="button" className={viewMode === "grid" ? "on" : ""} aria-label="Grid view" title="Grid view" onClick={() => switchView("grid")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg></button>
          </div>
        </div>
        <div className="reg-filters">
          <select aria-label="Filter by source" value={s.src || ""} onChange={(e) => set("src", e.target.value)}><option value="">All sources</option>{Object.entries(VERIF).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
          <select aria-label="Filter by role" value={s.role || ""} onChange={(e) => set("role", e.target.value)}><option value="">All roles</option>{roles.map((r) => <option key={r}>{r}</option>)}</select>
          <select aria-label="Filter by utility" value={s.util || ""} onChange={(e) => set("util", e.target.value)}><option value="">All utilities</option>{utils.map((r) => <option key={r}>{r}</option>)}</select>
          <select aria-label="Filter by adoption stage" value={s.stage || ""} onChange={(e) => set("stage", e.target.value)}><option value="">Any adoption stage</option>{data.stages.map((x) => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}</select>
          <select aria-label="Sort projects" value={sort} onChange={(e) => set("sort", e.target.value === "name" ? "" : e.target.value)}>{[["name", "Sort: name"], ["complete", "Sort: record completeness"], ["stage", "Sort: adoption stage"], ["gh", "Sort: momentum"], ["rel", "Sort: relationships"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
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
                      <FlipBtn p={p} back={false} onFlip={flip} />
                      <div className="pc-top"><Logo p={p} /><div className="pc-id"><b>{p.name}</b>{p.focus && <button type="button" className="pc-util" aria-pressed={focusF === p.focus} title={`${p.name} focuses on ${p.focus}. Click to show only ${p.focus} projects; click again to clear.`} onClick={(e) => { e.stopPropagation(); setN(60); setFocusF(focusF === p.focus ? "" : p.focus!); }}>{p.focus}</button>}</div></div>
                      <p className="pc-desc">{p.tagline?.text || p.descriptions[0]?.text || "No description in the source directories."}</p>
                      <div className="pc-tags">{tags(p).length ? tags(p).map((t) => <span key={t} className="pill">{t}</span>) : p.categories[0] ? <span className="pill">{p.categories[0]}</span> : <span className="na">none tagged</span>}</div>
                      <div className="pc-foot"><GitTag g={g} /><AnalyseBtn p={p} /></div>
                    </div>
                    <div className="pc-face pc-back">
                      <FlipBtn p={p} back onFlip={flip} />
                      <div className="pc-top"><Logo p={p} /><div className="pc-id"><b>{p.name}</b><span>{STAGE_LABEL[p.adoption.stage]}</span></div></div>
                      <div className="pc-more">
                        <div><span>Adoption</span><b>{STAGE_LABEL[p.adoption.stage]}{p.adoption.news_mentions ? ` · ${p.adoption.news_mentions} news` : ""}</b></div>
                        <div><span>Public code</span><b>{g.repos ? `${g.score != null ? g.score.toFixed(1) : "—"} · ${g.repos} repos` : "none linked"}</b></div>
                        <div><span>Company URL</span><b>{site ? <a className="pc-url" href={site} target="_blank" rel="noopener noreferrer">{hostOf(site)}</a> : "none"}</b></div>
                        <div><span>GitHub URL</span><b>{ghUrl ? <a className="pc-url" href={ghUrl} target="_blank" rel="noopener noreferrer">{ghUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "")}</a> : "none"}</b></div>
                      </div>
                      <div className="pc-actions"><Link className="pc-open" to="/app/$" params={{ _splat: `project/${p.id}` }}>Open project →</Link><AnalyseBtn p={p} /></div>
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
                <tr key={p.id} className="row" onClick={() => navigate({ to: "/app/$", params: { _splat: `project/${p.id}` } })}>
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
