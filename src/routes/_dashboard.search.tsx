import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { algoliaSearch, loadRegistry, localSearch, PAGES, type Filters, type Hit, type Results } from "@/components/dashboard/search-data";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/site/PageHeader";

const str = (v: unknown) => (typeof v === "string" ? v : "");
type S = { q?: string; type?: string; cat?: string; git?: string; field?: string; sort?: string; kind?: string; exact?: string };

const T = "Search — Canton Signals";
const D = "Search Canton projects, repositories, research, news and dashboard pages with advanced filters.";
export const Route = createFileRoute("/_dashboard/search")({
  validateSearch: (s: Record<string, unknown>): S => {
    const o: S = {};
    for (const k of ["q", "type", "cat", "git", "field", "sort", "kind", "exact"] as const) if (str(s[k])) o[k] = str(s[k]);
    return o;
  },
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: SearchPage,
});

const num = (n: number) => n.toLocaleString();

function SearchPage() {
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/search" });
  const F: Filters = { q: (s.q || "").trim(), type: s.type || "all", cat: s.cat || "", git: s.git || "", field: s.field || "any", sort: s.sort || "rel", kind: s.kind || "", exact: s.exact === "1" };
  const [draft, setDraft] = useState(F.q);
  useEffect(() => setDraft(F.q), [F.q]);

  const set = (ch: Partial<Record<keyof S, string>>) => navigate({
    search: (prev: S) => {
      const n: S = { ...prev, ...ch };
      (Object.keys(n) as (keyof S)[]).forEach((k) => { const v = n[k]; if (!v || (k === "type" && v === "all") || (k === "field" && v === "any") || (k === "sort" && v === "rel")) delete n[k]; });
      return n;
    },
  });

  const reg = useQuery({ queryKey: ["registry-facets"], queryFn: async () => {
    const R = await loadRegistry();
    return { cats: [...new Set(R.projects.flatMap((p) => [...(p.categories ?? []), ...p.roles]))].filter(Boolean).sort(), kinds: [...new Set(R.news.map((n) => n.kind).filter(Boolean) as string[])].sort() };
  }, staleTime: Infinity });

  const res = useQuery({
    queryKey: ["search", F.q, F.cat, F.git, F.field, F.kind, F.exact],
    queryFn: () => algoliaSearch(F).catch(() => localSearch(F)),
    enabled: !!F.q, staleTime: 60_000,
  });

  const t = F.q.toLowerCase();
  const pages = t ? PAGES.filter((x) => `${x.l} ${x.g}`.toLowerCase().includes(t)) : [];
  const data: Results | undefined = res.data && sortAll(res.data, F.sort);
  const counts: { projects: number; research: number; repos: number; news: number; pages: number } = { ...(data?.counts ?? { projects: 0, research: 0, repos: 0, news: 0 }), pages: pages.length };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs: [string, string, number][] = [["all", "All", total], ["projects", "Projects", counts.projects], ["research", "Research", counts.research], ["repos", "Repositories", counts.repos], ["news", "News", counts.news], ["pages", "Pages", counts.pages]];
  const active = ([F.cat && ["cat", F.cat], F.git && ["git", F.git === "yes" ? "Git connected" : "No Git data"], F.kind && ["kind", F.kind.replace("_", " ")], F.field === "name" && ["field", "Titles only"], F.exact && ["exact", "Exact phrase"]].filter(Boolean)) as [keyof S, string][];
  const show = (k: string) => F.type === "all" || F.type === k;
  const lim = F.type === "all" ? 8 : 100;

  const sec = (k: string, title: string, n: number, body: React.ReactNode) => show(k) && n ? (
    <section className="card srch-sec">
      <div className="section-heading"><h2>{title}</h2><span className="pill">{num(n)}</span></div>
      {body}
      {n > lim && <a className="srch-more" href="#" onClick={(e) => { e.preventDefault(); set({ type: k }); }}>Show all {num(n)} →</a>}
    </section>
  ) : null;
  const row = (h: Hit, right: React.ReactNode, i: number) => h.external || !h.href.startsWith("#/")
    ? <a key={i} href={h.href} target="_blank" rel="noopener noreferrer"><span><b>{h.name}</b><small>{h.desc}</small></span><span>{right}</span></a>
    : <Link key={i} to="/$" params={{ _splat: h.href.slice(2) }}><span><b>{h.name}</b><small>{h.desc}</small></span><span className="srch-meta">{right}</span></Link>;
  const gitTag = (h: Hit) => h.git === undefined ? null : h.git
    ? <span className="git-tag on" data-tip="Public repositories tracked — see the Git tab on the details page"><i />Git connected</span>
    : <span className="git-tag" data-tip="No public GitHub repositories are linked to this project yet"><i />No Git data</span>;

  return (
    <main>
      <PageHeader as="header" className="page-head-inset" eyebrow="Search" primary={F.q ? `Results for “${F.q}”` : "Search Canton Signals."} secondary={F.q ? undefined : "Projects, code, research, news."} />
      <form className="search-page" role="search" onSubmit={(e) => { e.preventDefault(); set({ q: draft.trim() }); }}>
        <Input name="q" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search projects, repositories, research, news and pages" />
        <button className="action-btn primary">Search</button>
      </form>
      <div className="srch-tabs" role="tablist">
        {tabs.map(([k, l, n]) => <a key={k} role="tab" href="#" className={F.type === k ? "on" : ""} onClick={(e) => { e.preventDefault(); set({ type: k }); }}>{l}<span>{num(F.q ? n : 0)}</span></a>)}
      </div>
      <div className="srch-layout">
        <aside className="card srch-filters">
          <div className="srch-fh"><b>Advanced filters</b>{active.length > 0 && <a href="#" onClick={(e) => { e.preventDefault(); set({ cat: "", git: "", kind: "", field: "", exact: "" }); }}>Reset</a>}</div>
          <label>Match in<KitSelect value={F.field} onChange={(e) => set({ field: e.target.value })}><option value="any">All fields</option><option value="name">Titles &amp; names only</option></KitSelect></label>
          <label className="srch-check"><input type="checkbox" checked={F.exact} onChange={(e) => set({ exact: e.target.checked ? "1" : "" })} /> Exact phrase</label>
          <label>Sort by<KitSelect value={F.sort} onChange={(e) => set({ sort: e.target.value })}><option value="rel">Relevance</option><option value="name">Name A–Z</option><option value="stars">Most GitHub activity</option></KitSelect></label>
          <div className="srch-grp">Projects</div>
          <label>Category<KitSelect value={F.cat} onChange={(e) => set({ cat: e.target.value })}><option value="">Any category</option>{reg.data?.cats.map((c) => <option key={c} value={c}>{c}</option>)}</KitSelect></label>
          <label>GitHub<KitSelect value={F.git} onChange={(e) => set({ git: e.target.value })}><option value="">Any</option><option value="yes">Git connected</option><option value="no">No Git data</option></KitSelect></label>
          <div className="srch-grp">News</div>
          <label>Source type<KitSelect value={F.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">Any source</option>{reg.data?.kinds.map((k) => <option key={k} value={k}>{k.replace("_", " ")}</option>)}</KitSelect></label>
        </aside>
        <div className="srch-results">
          {!F.q ? <p className="lede">Type a company, repository, topic or page name. Use the filters to narrow results.</p>
            : !data ? <p className="lede">Searching…</p>
            : <>
              {active.length > 0 && <div className="srch-chips">{active.map(([k, l]) => <a key={k} href="#" onClick={(e) => { e.preventDefault(); set({ [k]: "" }); }}>{l} ×</a>)}</div>}
              {!total ? <div className="card srch-empty"><b>Nothing matched “{F.q}”.</b><p>Try a shorter word, turn off “Exact phrase”, or reset the filters.</p></div>
                : <p className="srch-total">{num(total)} results{F.type !== "all" ? ` · showing ${tabs.find((x) => x[0] === F.type)?.[1]}` : ""}</p>}
              {sec("projects", "Projects", counts.projects, <div className="relation-list">{data.projects.slice(0, lim).map((p, i) => row(p, gitTag(p), i))}</div>)}
              {sec("research", "Research", counts.research, <div className="relation-list">{data.research.slice(0, lim).map((d, i) => row(d, "→", i))}</div>)}
              {sec("repos", "Repositories", counts.repos, <div className="relation-list">{data.repos.slice(0, lim).map((r, i) => row(r, `${num(r.stars)} ★`, i))}</div>)}
              {sec("news", "News", counts.news, <div className="news-list">{data.news.slice(0, lim).map((a, i) => <a key={i} href={a.href} target="_blank" rel="noopener noreferrer"><time>{a.published || "Undated"}</time><span>{a.name}</span><small>{a.kind.replace("_", " ")} ↗</small></a>)}</div>)}
              {sec("pages", "Pages", pages.length, <div className="relation-list">{pages.slice(0, lim).map((x) => <Link key={x.k} to="/$" params={{ _splat: x.k }}><span><b>{x.l}</b><small>{x.g}</small></span><span>→</span></Link>)}</div>)}
            </>}
        </div>
      </div>
    </main>
  );
}

function sortAll(d: Results, sort: string): Results {
  const by = (l: Hit[]) => sort === "name" ? [...l].sort((a, b) => a.name.localeCompare(b.name)) : sort === "stars" ? [...l].sort((a, b) => b.stars - a.stars) : l;
  const news = sort === "name" ? by(d.news) : [...d.news].sort((a, b) => b.published.localeCompare(a.published));
  return { ...d, projects: by(d.projects), research: by(d.research), repos: by(d.repos), news };
}
