import { useEffect, useState } from "react";

type Facts = { repo: { description?: string; language?: string; stargazers_count?: number; forks_count?: number; open_issues_count?: number; pushed_at?: string } | null; commits: any[] };
const cache = new Map<string, Facts>();
const d = (v?: string) => (v ? `${new Date(v).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })} · ${new Date(v).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "—");
const n = (v?: number) => (v == null ? "—" : Number(v).toLocaleString());

export const githubRepoOf = (url: string) => { const m = url.match(/github\.com\/([^/?#]+)\/([^/?#]+)/i); return m ? `${m[1]}/${m[2]}` : ""; };

/** Short, factual repository summary shown instead of a scraped article for GitHub stories. */
export function GithubFacts({ url }: { url: string }) {
  const name = githubRepoOf(url);
  const [f, setF] = useState<Facts | null>(name ? cache.get(name) ?? null : null);
  useEffect(() => {
    if (!name || cache.has(name)) return;
    const get = (u: string) => fetch(u, { headers: { Accept: "application/vnd.github+json" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    Promise.all([get(`https://api.github.com/repos/${name}`), get(`https://api.github.com/repos/${name}/commits?per_page=5`)]).then(([repo, commits]) => {
      const v = { repo, commits: Array.isArray(commits) ? commits : [] }; cache.set(name, v); setF(v);
    });
  }, [name]);
  if (!name) return null;
  if (!f) return <p className="site-p">Loading repository facts…</p>;
  const r = f.repo ?? {} as NonNullable<Facts["repo"]>;
  const rows: [string, React.ReactNode][] = [["Repository", <a href={`https://github.com/${name}`} target="_blank" rel="noopener noreferrer">{name}</a>], ["Language", r.language || "—"], ["Stars", n(r.stargazers_count)], ["Forks", n(r.forks_count)], ["Open issues", n(r.open_issues_count)], ["Last push", d(r.pushed_at)]];
  return (
    <div className="intel-body">
      {r.description && <p className="site-p">{r.description}</p>}
      <section className="intel-meta-grid">{rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</section>
      {f.commits.length > 0 && <><h3 style={{ marginTop: 24 }}>Latest commits</h3><ul className="site-p intel-list">{f.commits.slice(0, 5).map((c) => <li key={c.sha}><a href={c.html_url} target="_blank" rel="noopener noreferrer">{String(c.commit?.message || "").split("\n")[0]?.slice(0, 110)}</a> — {c.commit?.author?.name || c.author?.login}, {d(c.commit?.author?.date)}</li>)}</ul></>}
    </div>
  );
}
