import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { loadRegistryData, STAGE_LABEL, VERIF, type Gh, type Project } from "@/components/dashboard/registry-data";
import { Button } from "@/components/ui/button";
import { ViewToggle } from "@/components/foundation/controls";
import { Avatar, Chip, Meter } from "@/components/redesign/kit";
import "@/components/redesign/redesign.css";
import { MobileFilterSheet } from "@/components/foundation/MobileFilterSheet";
import { ArrowDown, ArrowUp, ExternalLink, Github, Globe, SlidersHorizontal, X } from "lucide-react";
import { DataState } from "@/components/foundation/layout";

const regQuery = queryOptions({ queryKey: ["registry-data"], queryFn: loadRegistryData, staleTime: 60 * 60_000 });
type S = { q?: string | undefined; src?: string | undefined; role?: string | undefined; util?: string | undefined; stage?: string | undefined; sort?: string | undefined };
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

const T = "Project registry — Canton Open Intelligence";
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
  errorComponent: ({ error }) => <main><h1>Project registry</h1><p className="lede">{error instanceof Error ? error.message : "Could not load the registry."}</p></main>,
});

const num = (n: number) => n.toLocaleString("en-US");

/** Opens the shared Agent focused on this project (same message the static dashboard posts). */
function analyse(p: Project, g: Gh) {
  const site = p.website || p.links.find((l) => l.type === "website")?.url || "";
  window.postMessage({ type: "ci:analyse", project: { id: p.id, name: p.name, website: site, category: [...(p.categories || []), ...(p.roles || [])].slice(0, 3).join(", "), summary: (p.tagline?.text || p.descriptions[0]?.text || "").slice(0, 600), git: g.repos } }, window.location.origin);
}

const SORTS: [string, string][] = [["name", "Name"], ["complete", "Record completeness"], ["stage", "Adoption stage"], ["gh", "Momentum"], ["rel", "Relationships"]];
const VTONE: Record<string, "good" | "blue" | "warn"> = { good: "good", blue: "blue", warn: "warn" };

function RegistryPage() {
  const data = useSuspenseQuery(regQuery).data;
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/app/registry" });
  const set = (k: keyof S, v: string) => navigate({ search: (prev: S) => ({ ...prev, [k]: v || undefined }), replace: true });
  const [n, setN] = useState(48);
  const [viewMode, setView] = useState<"grid" | "list">(() => (typeof localStorage !== "undefined" && localStorage.getItem("ci-regview") === "list" ? "list" : "grid"));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sort = s.sort || "name";
  const zero: Gh = { repos: 0, score: null };
  const gh = (id: string) => data.gh[id] ?? zero;

  const utils = useMemo(() => [...new Set(data.projects.flatMap((p) => p.utilities))].sort(), [data]);
  const roles = useMemo(() => [...new Set(data.projects.flatMap((p) => p.roles))].sort(), [data]);
  const rows = useMemo(() => {
    const ql = (s.q || "").toLowerCase();
    const r = data.projects.filter((p) => (!s.src || p.verification === s.src) && (!s.role || p.roles.includes(s.role)) && (!s.util || p.utilities.includes(s.util)) && (!s.stage || p.adoption.stage === s.stage) &&
      (!ql || `${p.name} ${p.tagline?.text || ""} ${p.descriptions.map((d) => d.text).join(" ")} ${p.facts["Legal Name"]?.value || ""} ${(p.aliases || []).map((a) => a.name).join(" ")}`.toLowerCase().includes(ql)));
    const sorts: Record<string, (a: Project, b: Project) => number> = {
      name: (a, b) => a.name.localeCompare(b.name), complete: (a, b) => b.completeness - a.completeness,
      stage: (a, b) => b.adoption.stage_index - a.adoption.stage_index || b.adoption.news_mentions - a.adoption.news_mentions,
      gh: (a, b) => (gh(b.id).score ?? -1) - (gh(a.id).score ?? -1), rel: (a, b) => b.relationship_count - a.relationship_count,
    };
    return r.sort(sorts[sort] ?? ((a, b) => a.name.localeCompare(b.name)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, s.q, s.src, s.role, s.util, s.stage, sort]);
  // Result-set summary (counts of the filtered rows only).
  const sum = useMemo(() => ({ git: rows.filter((p) => gh(p.id).repos).length, both: rows.filter((p) => p.verification === "listed_by_both").length, prod: rows.filter((p) => p.adoption.stage_index >= 3).length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows]);

  const switchView = (v: "grid" | "list") => { setView(v); localStorage.setItem("ci-regview", v); };
  const tags = (p: Project) => [...p.roles.filter((r) => !r.startsWith("Apps (")), ...p.utilities].slice(0, 3);
  const site = (p: Project) => p.website || p.links.find((l) => l.type === "website")?.url;
  const ghUrl = (p: Project) => p.links.find((l) => l.type === "github")?.url;
  const more = rows.length > n && <div className="reg-more"><Button variant="outline" onClick={() => setN(n + 48)}>Show {Math.min(48, rows.length - n)} more · {num(rows.length - n)} remaining</Button></div>;
  const AnalyseBtn = ({ p }: { p: Project }) => <Button variant="outline" size="sm" className="rd-analyse" type="button" aria-label={`Analyse ${p.name}`} title={`Run a deeper analysis of ${p.name}`} onClick={(e) => { e.stopPropagation(); analyse(p, gh(p.id)); }}><i className="pa-orb" />Analyse</Button>;
  const active = (["src", "role", "util", "stage"] as const).filter(k => s[k]);
  const clear = () => { setN(48); void navigate({ search: (prev: S) => ({ ...prev, src: undefined, role: undefined, util: undefined, stage: undefined }), replace: true }); };
  const chipLabel = (k: typeof active[number]) => k === "src" ? VERIF[s[k] || ""]?.[0] : k === "stage" ? STAGE_LABEL[s[k] || ""] : s[k];
  const KEY: Record<string, string> = { src: "Source", role: "Role", util: "Utility", stage: "Adoption" };
  const filterFields = <>
    <label>Source<select aria-label="Filter by source" value={s.src || ""} onChange={e => set("src", e.target.value)}><option value="">All sources</option>{Object.entries(VERIF).map(([k,v]) => <option key={k} value={k}>{v[0]}</option>)}</select></label>
    <label>Role<select aria-label="Filter by role" value={s.role || ""} onChange={e => set("role", e.target.value)}><option value="">All roles</option>{roles.map(r => <option key={r}>{r}</option>)}</select></label>
    <label>Utility<select aria-label="Filter by utility" value={s.util || ""} onChange={e => set("util", e.target.value)}><option value="">All utilities</option>{utils.map(r => <option key={r}>{r}</option>)}</select></label>
    <label>Adoption<select aria-label="Filter by adoption stage" value={s.stage || ""} onChange={e => set("stage", e.target.value)}><option value="">Any stage</option>{data.stages.map(x => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}</select></label>
  </>;
  const sortSelect = <label className="rd-sort">Sort<select aria-label="Sort projects" value={sort} onChange={(e) => set("sort", e.target.value === "name" ? "" : e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const Th = ({ k, children, className }: { k?: string; children: React.ReactNode; className?: string }) => (
    <th scope="col" className={className} aria-sort={k && sort === k ? (k === "name" ? "ascending" : "descending") : undefined}>
      {k ? <button type="button" className="rd-th" onClick={() => set("sort", k === "name" ? "" : k)}>{children}{sort === k ? (k === "name" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : null}</button> : children}
    </th>
  );
  const detail = (p: Project) => ({ to: "/app/$" as const, params: { _splat: `project/${p.id}` } });

  return (
    <main className="rd rd-reg">
      <header className="rd-pagehead">
        <div>
          <div className="rd-eyebrow">Intelligence · Master ecosystem database</div>
          <h1>Project registry</h1>
          <p>One canonical record per project, merged from the official directory and the independent Canton Wiki. Records merge only on identical names, or same website domain plus a name prefix; everything else stays separate and is linked in the graph.</p>
        </div>
        <dl className="rd-headstats" aria-label="Current results">
          <div><dt>Showing</dt><dd>{num(rows.length)}<small> / {num(data.projects.length)}</small></dd></div>
          <div><dt>Git connected</dt><dd>{num(sum.git)}</dd></div>
          <div><dt>Both directories</dt><dd>{num(sum.both)}</dd></div>
          <div><dt>Production+ claims</dt><dd>{num(sum.prod)}</dd></div>
        </dl>
      </header>

      <div className="rd-toolbar" role="search">
        <input className="rd-search" type="search" aria-label="Search projects" placeholder="Search name, description, legal name…" value={s.q || ""} onChange={(e) => { setN(48); set("q", e.target.value); }} />
        <div className="rd-toolbar-filters">{filterFields}</div>
        <Button variant="outline" className="rd-filterbtn" onClick={() => setFiltersOpen(true)} aria-label={`Filters${active.length ? `, ${active.length} active` : ""}`}><SlidersHorizontal className="size-4" />Filters{active.length ? <span className="rd-count">{active.length}</span> : null}</Button>
        {sortSelect}
        <ViewToggle value={viewMode} onValueChange={switchView} />
      </div>
      <MobileFilterSheet open={filtersOpen} onOpenChange={setFiltersOpen}>{filterFields}<Button variant="outline" onClick={clear}>Clear all filters</Button><Button onClick={() => setFiltersOpen(false)}>Show {num(rows.length)} projects</Button></MobileFilterSheet>
      {!!active.length && <div className="rd-chips" aria-label="Active filters">{active.map(k => <button type="button" className="rd-fchip" key={k} onClick={() => set(k, "")} aria-label={`Remove ${KEY[k]} filter ${chipLabel(k)}`}><em>{KEY[k]}</em>{chipLabel(k)}<X className="size-3" /></button>)}<button type="button" className="rd-linkbtn" onClick={clear}>Clear all</button></div>}
      {!rows.length && <DataState kind="empty" title="No matching projects" description="No existing registry records match these filters." />}

      {viewMode === "grid" ? (
        <>
          <ul className="rd-pgrid" aria-label="Projects">
            {rows.slice(0, n).map((p) => {
              const g = gh(p.id), v = VERIF[p.verification] ?? ["", ""], w = site(p), gu = ghUrl(p);
              const t = tags(p).length ? tags(p) : p.categories.slice(0, 1);
              return (
                <li key={p.id} className="rd-pcard">
                  <div className="rd-pcard-h">
                    <Avatar name={p.name} logo={p.logo} size={44} />
                    <div className="rd-pcard-id">
                      <h2><Link {...detail(p)} className="rd-stretch">{p.name}</Link></h2>
                      <span className={`rd-ver t-${VTONE[v[1]] ?? "quiet"}`}><i />{v[0]}</span>
                    </div>
                    <Chip tone={g.repos ? "brand" : "quiet"} title={g.repos ? `${g.repos} public repositories tracked` : "No public GitHub repositories linked"}><Github className="size-3" />{g.repos ? `${g.repos} repo${g.repos > 1 ? "s" : ""}` : "No Git"}</Chip>
                  </div>
                  <p className="rd-pcard-d">{p.tagline?.text || p.descriptions[0]?.text || "No description in the source directories."}</p>
                  <div className="rd-pcard-tags">{t.length ? t.map((x) => <Chip key={x}>{x}</Chip>) : <span className="rd-na">Not tagged</span>}</div>
                  <dl className="rd-pcard-m">
                    <div><dt>Adoption</dt><dd>{STAGE_LABEL[p.adoption.stage]}</dd></div>
                    <div><dt>Momentum</dt><dd><Meter v={g.score} label={`Momentum ${p.name}`} /></dd></div>
                    <div><dt>Record</dt><dd><Meter v={p.completeness} label={`Record completeness ${p.name}`} /></dd></div>
                  </dl>
                  <div className="rd-pcard-f">
                    <AnalyseBtn p={p} />
                    <span className="rd-pcard-links">
                      {w && <a href={w} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} website`} title={w}><Globe className="size-4" /></a>}
                      {gu && <a href={gu} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} on GitHub`} title={gu}><Github className="size-4" /></a>}
                    </span>
                    <Link {...detail(p)} className="rd-open" aria-label={`View ${p.name} details`}>Details →</Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {more}
        </>
      ) : (
        <div className="rd-panel rd-tablepanel">
          <div className="rd-table-wrap"><table className="rd-table rd-regtable">
            <caption className="sr-only">Registry projects, {rows.length} results. Column headers sort the list.</caption>
            <thead><tr><Th k="name">Project</Th><Th>Roles &amp; utilities</Th><Th>Source</Th><Th k="stage">Adoption</Th><Th k="gh">Momentum</Th><Th k="rel" className="n">Links</Th><Th k="complete">Record</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>{rows.slice(0, n).map((p) => {
              const g = gh(p.id), v = VERIF[p.verification] ?? ["", ""], t = tags(p);
              return (
                <tr key={p.id}>
                  <td><div className="rd-namecell"><Avatar name={p.name} logo={p.logo} size={30} /><div><Link {...detail(p)}>{p.name}</Link><small>{p.tagline?.text || p.descriptions[0]?.text || ""}</small></div></div></td>
                  <td>{t.length ? t.map((x) => <Chip key={x}>{x}</Chip>) : p.categories[0] ? <Chip>{p.categories[0]}</Chip> : <span className="rd-na">—</span>}</td>
                  <td><span className={`rd-ver t-${VTONE[v[1]] ?? "quiet"}`}><i />{v[0]}</span></td>
                  <td>{STAGE_LABEL[p.adoption.stage]}{p.adoption.news_mentions ? <small className="rd-sub"> · {p.adoption.news_mentions} news</small> : null}</td>
                  <td>{g.repos ? <><Meter v={g.score} label={`Momentum ${p.name}`} /><small className="rd-sub">{g.repos} repos</small></> : <span className="rd-na">No Git</span>}</td>
                  <td className="n">{p.relationship_count}</td>
                  <td><Meter v={p.completeness} label={`Record completeness ${p.name}`} /></td>
                  <td className="rd-actions"><AnalyseBtn p={p} /><Link {...detail(p)} aria-label={`Open ${p.name}`}><ExternalLink className="size-4" /></Link></td>
                </tr>
              );
            })}</tbody>
          </table></div>
          {more}
        </div>
      )}
    </main>
  );
}
