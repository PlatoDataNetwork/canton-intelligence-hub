import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ResponsiveImage } from "@/components/ResponsiveImage";

type Live = { login: string; name?: string; avatar?: string; url: string; bio?: string; location?: string; followers: number; public_repos: number; created?: string; stars: number; forks: number; open_issues: number; languages: [string, number][]; repos: { n: string; u: string; d: string; l: string | null; s: number; f: number; i: number; p: string; fork: boolean; archived: boolean; t: string[] }[]; fetched: string };
type Fallback = { login: string; name?: string; avatar?: string; followers?: number; public_repos?: number; url: string; stars: number; forks: number; repos: { n: string; u: string; d: string; l?: string | null; s: number; f: number; p: string }[] };

const num = (n?: number) => n == null ? "—" : n.toLocaleString("en-US");
const PAGE = 12;

function Owner({ login, fallback }: { login: string; fallback?: Fallback | undefined }) {
  const [sort, setSort] = useState<"pushed" | "stars">("pushed");
  const [all, setAll] = useState(false);
  const [{ data: live, isLoading, isError }] = useQueries({ queries: [{ queryKey: ["gh-owner", login], queryFn: async () => { const r = await fetch(`/api/public/github-owner?login=${encodeURIComponent(login)}&soft=1`); if (r.status === 204 || r.status === 404) return null; if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Live>; }, staleTime: 30 * 60_000, retry: 1 }] });
  // null: the site does not track this account live, so the saved snapshot is the whole story.
  const data = live ?? undefined;
  const o = data ?? (fallback ? { ...fallback, open_issues: undefined, languages: [], repos: fallback.repos.map((r) => ({ ...r, l: r.l ?? null, i: 0, fork: false, archived: false, t: [] })) } as unknown as Live : undefined);
  if (!o) return <div className="as-gh-o"><p className="as-muted">{isLoading ? `Loading @${login} from GitHub…` : live === null ? `Canton Signals does not track @${login} on GitHub yet.` : `GitHub account @${login} is unavailable right now.`}</p></div>;
  const repos = [...o.repos].sort((a, b) => sort === "stars" ? b.s - a.s : b.p.localeCompare(a.p));
  const shown = all ? repos : repos.slice(0, PAGE);
  return <div className="as-gh-o">
    <a className="as-gh-h" href={o.url} target="_blank" rel="noreferrer">{o.avatar && <ResponsiveImage src={o.avatar} alt="" width={36} height={36} />}<b>{o.name || o.login}</b><small>@{o.login} · {num(o.public_repos)} repos · ★ {num(o.stars)} · ⑂ {num(o.forks)}{o.open_issues != null && <> · {num(o.open_issues)} open issues</>} · {num(o.followers)} followers{o.location && <> · {o.location}</>}{o.created && <> · since {o.created.slice(0, 4)}</>}</small></a>
    {o.bio && <p className="as-muted">{o.bio}</p>}
    {o.languages?.length > 0 && <div className="as-gh-langs">{o.languages.map(([l, c]) => <span key={l}>{l} <em>{c}</em></span>)}</div>}
    <div className="as-gh-bar"><small>{data ? `Live from GitHub · ${repos.length} repos` : live === null ? `Saved snapshot · ${repos.length} repos` : isError ? "Showing saved snapshot (GitHub unavailable)" : "Showing saved snapshot · loading live data…"}</small>
      <div><button className={sort === "pushed" ? "on" : ""} onClick={() => setSort("pushed")}>Recently updated</button><button className={sort === "stars" ? "on" : ""} onClick={() => setSort("stars")}>Most stars</button></div></div>
    <div className="as-repos">{shown.map((r) => <a key={r.u} href={r.u} target="_blank" rel="noreferrer"><b>{r.n}{r.archived && " · archived"}{r.fork && " · fork"}</b><p>{r.d || "No description."}</p><small>{r.l && <>{r.l} · </>}★ {num(r.s)} · ⑂ {num(r.f)}{r.i > 0 && <> · {num(r.i)} issues</>}{r.p && <> · pushed {r.p}</>}</small></a>)}</div>
    {repos.length > PAGE && <button className="as-gh-more" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${repos.length} repositories`}</button>}
  </div>;
}

export function LiveGithub({ logins, fallback }: { logins: string[]; fallback: Fallback[] }) {
  if (!logins.length) return <p className="as-muted">No GitHub organisation is linked to this project.</p>;
  return <>{logins.map((l) => <Owner key={l} login={l} fallback={fallback.find((f) => f.login.toLowerCase() === l.toLowerCase())} />)}</>;
}
