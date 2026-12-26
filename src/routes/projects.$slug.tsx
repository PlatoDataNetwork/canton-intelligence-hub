import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { SiteLayout, meta } from "@/components/site/SiteLayout";
import "@/site/oi.css";
import { checkWebsiteProject, type AddressStatus } from "@/lib/real-address/address.functions";

// Project detail: description, linked repositories with star counts, recent signals and related whitepapers.

type Repo = { repo_id: string; repo_url: string; language: string; stars: number; forks: number; open_issues: number; last_commit_at: string | null; contributor_count: number };
type Sig = { signal_id: string; title: string; signal_type: string; published_at: string | null; url: string };
type Paper = { paper_id: string; title: string; file_url: string; abstract: string; published_at: string | null };
type Detail = {
  project: { project_id: string; slug: string; name: string; description: string; category: string; website_url: string | null; github_org: string | null; twitter_handle: string | null; status: string };
  repositories: Repo[];
  signals: Sig[];
  whitepapers: Paper[];
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

export const Route = createFileRoute("/projects/$slug")({
  // A real 404 only from the server, and only when the lookup worked and found no such project; a failed or
  // slow lookup keeps today's page. In the browser the page loads the project itself, as before.
  loader: async ({ params }) => {
    if (typeof window !== "undefined") return;
    const status = await checkWebsiteProject({ data: { slug: params.slug } }).catch((): AddressStatus => "error");
    if (status === "missing") throw notFound();
  },
  head: () =>
    meta(
      "Project — Canton Signals",
      "A Canton Network project: description, repositories, recent signals and related research.",
    ),
  component: ProjectDetailPage,
});

function ProjectDetailPage() {
  const { slug } = Route.useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["oi-project", slug],
    queryFn: async () => {
      const r = await fetch(`/api/public/projects?slug=${encodeURIComponent(slug)}`);
      if (!r.ok) throw new Error("Project unavailable");
      return (await r.json()) as Detail;
    },
  });

  return (
    <SiteLayout>
      <div className="oi-detail">
        <Link to="/projects" className="oi-back">← All projects</Link>
        {isLoading && <p className="oi-empty">Loading project…</p>}
        {(isError || (!isLoading && !data)) && <p className="oi-empty">This project could not be found.</p>}
        {data && (
          <>
            <h1>{data.project.name}</h1>
            <span className="oi-cat">{data.project.category || "Project"} · {data.project.status}</span>
            <p className="oi-desc">{data.project.description || "No description yet."}</p>
            <div className="oi-links">
              {data.project.website_url && (
                <a href={data.project.website_url} target="_blank" rel="nofollow noopener noreferrer">Website ↗</a>
              )}
              {data.project.github_org && (
                <a href={`https://github.com/${data.project.github_org}`} target="_blank" rel="nofollow noopener noreferrer">GitHub ↗</a>
              )}
              {data.project.twitter_handle && (
                <a href={`https://x.com/${data.project.twitter_handle}`} target="_blank" rel="nofollow noopener noreferrer">X ↗</a>
              )}
            </div>

            <section className="oi-sec">
              <h2>Repositories</h2>
              {!data.repositories.length && <p className="oi-empty">No repositories tracked yet.</p>}
              {data.repositories.map((r) => (
                <a key={r.repo_id} href={r.repo_url} target="_blank" rel="nofollow noopener noreferrer" className="oi-repo">
                  <b>{r.repo_url.replace(/^https?:\/\/(www\.)?github\.com\//, "")}</b>
                  <span>★ {r.stars} · ⑂ {r.forks}{r.language ? ` · ${r.language}` : ""}</span>
                </a>
              ))}
            </section>

            <section className="oi-sec">
              <h2>Recent signals</h2>
              {!data.signals.length && <p className="oi-empty">No signals linked to this project yet.</p>}
              {data.signals.map((s) => (
                <a key={s.signal_id} href={s.url} target="_blank" rel="nofollow noopener noreferrer" className="oi-minisig">
                  <small>{s.signal_type} · {fmt(s.published_at)}</small>
                  {s.title}
                </a>
              ))}
            </section>

            <section className="oi-sec">
              <h2>Related research</h2>
              {!data.whitepapers.length && <p className="oi-empty">No whitepapers linked to this project yet.</p>}
              {data.whitepapers.map((w) => (
                <a key={w.paper_id} href={w.file_url} target="_blank" rel="nofollow noopener noreferrer" className="oi-minisig">
                  <small>Whitepaper · {fmt(w.published_at)}</small>
                  {w.title}
                </a>
              ))}
            </section>
          </>
        )}
      </div>
    </SiteLayout>
  );
}
