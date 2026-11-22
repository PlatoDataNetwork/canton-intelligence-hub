import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { SiteLayout, meta } from "@/components/site/SiteLayout";
import "@/site/oi.css";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";

// Projects: searchable, filterable grid of the Canton project registry with repo and signal counts.

type ProjectRow = {
  project_id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  website_url: string | null;
  repositories: { count: number }[];
  signals: { count: number }[];
};

export const Route = createFileRoute("/projects/")({
  head: () =>
    meta(
      "Projects — Canton Signals",
      "The Canton Network project registry: every tracked company with its repositories, signals and research.",
    ),
  component: ProjectsPage,
});

function ProjectsPage() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["oi-projects", search, category, page],
    queryFn: async () => {
      const p = new URLSearchParams({ page: String(page), limit: "48" });
      if (search) p.set("q", search);
      if (category) p.set("category", category);
      const r = await fetch(`/api/public/projects?${p}`);
      if (!r.ok) throw new Error("Projects unavailable");
      return (await r.json()) as { projects: ProjectRow[]; total: number };
    },
  });

  const categories = [...new Set((data?.projects ?? []).map((p) => p.category).filter(Boolean))].sort();
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 48));

  return (
    <SiteLayout>
      <div className="oi">
        <header className="site-page-head" style={{ padding: "56px 0 20px" }}>
          <div className="site-eyebrow">Projects</div>
          <h1 className="site-h1">Projects</h1>
          <p className="site-p">The Canton Network project registry — {total > 0 ? `${total} tracked companies` : "every tracked company"} with repositories, signals and research.</p>
        </header>
        <form
          className="oi-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q.trim());
            setPage(1);
          }}
        >
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects…"
            aria-label="Search projects"
          />
          <KitSelect value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </KitSelect>
          <button type="submit" className="owa-send" style={{ height: 38 }}>Search</button>
        </form>
        {isLoading && <p className="oi-empty">Loading projects…</p>}
        {isError && <p className="oi-empty">Projects are unavailable right now.</p>}
        {data && !data.projects.length && <p className="oi-empty">No projects match this search.</p>}
        <div className="oi-grid">
          {(data?.projects ?? []).map((p) => (
            <Link key={p.project_id} to="/projects/$slug" params={{ slug: p.slug }} className="oi-proj">
              <small>{p.category || "Project"}</small>
              <b>{p.name}</b>
              <p>{p.description}</p>
              <span className="oi-counts">
                <span>{p.repositories?.[0]?.count ?? 0} repos</span>
                <span>{p.signals?.[0]?.count ?? 0} signals</span>
              </span>
            </Link>
          ))}
        </div>
        {pages > 1 && (
          <div className="oi-pager">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
            <span>Page {page} of {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
          </div>
        )}
      </div>
    </SiteLayout>
  );
}
