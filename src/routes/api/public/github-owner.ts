import { createFileRoute } from "@tanstack/react-router";

// Live GitHub profile + every public repo for one account, via the linked GitHub
// connection (anonymous fallback). Cached so overlays stay under rate limits.
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

async function gh(path: string) {
  const lov = process.env["LOVABLE_API_KEY"], key = process.env["GITHUB_API_KEY"];
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "canton-signals" };
  const viaGateway = !!(lov && key);
  if (viaGateway) { headers["Authorization"] = `Bearer ${lov}`; headers["X-Connection-Api-Key"] = key!; }
  let r = await fetch(`${viaGateway ? "https://connector-gateway.lovable.dev/github/" : "https://api.github.com/"}${path}`, { headers, signal: AbortSignal.timeout(12_000) });
  if (viaGateway && r.status === 403) r = await fetch(`https://api.github.com/${path}`, { headers: { Accept: headers["Accept"]!, "User-Agent": "canton-signals" }, signal: AbortSignal.timeout(12_000) });
  return r;
}

type Repo = { name: string; full_name: string; html_url: string; description: string | null; language: string | null; stargazers_count: number; forks_count: number; open_issues_count: number; pushed_at: string; fork: boolean; archived: boolean; topics?: string[]; license?: { spdx_id?: string } | null };

export const Route = createFileRoute("/api/public/github-owner")({
  server: { handlers: { GET: async ({ request }) => {
    const login = new URL(request.url).searchParams.get("login") ?? "";
    if (!LOGIN.test(login)) return Response.json({ error: "Invalid account" }, { status: 400 });
    try {
      const p = await gh(`users/${login}`);
      if (!p.ok) return Response.json({ error: `GitHub profile unavailable [${p.status}]` }, { status: p.status === 404 ? 404 : 502 });
      const prof = await p.json() as Record<string, unknown>;
      const base = prof["type"] === "Organization" ? `orgs/${login}/repos` : `users/${login}/repos`;
      const repos: Repo[] = [];
      for (let page = 1; page <= 5; page++) {
        const r = await gh(`${base}?per_page=100&page=${page}&sort=pushed`);
        if (!r.ok) break;
        const batch = await r.json() as Repo[];
        repos.push(...batch);
        if (batch.length < 100) break;
      }
      const body = {
        login: prof["login"], name: prof["name"], avatar: prof["avatar_url"], url: prof["html_url"], bio: prof["description"] ?? prof["bio"],
        blog: prof["blog"], location: prof["location"], followers: prof["followers"], public_repos: prof["public_repos"], created: prof["created_at"], type: prof["type"],
        stars: repos.reduce((s, r) => s + r.stargazers_count, 0), forks: repos.reduce((s, r) => s + r.forks_count, 0),
        open_issues: repos.reduce((s, r) => s + r.open_issues_count, 0),
        languages: Object.entries(repos.reduce<Record<string, number>>((m, r) => { if (r.language) m[r.language] = (m[r.language] ?? 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8),
        repos: repos.map((r) => ({ n: r.name, u: r.html_url, d: (r.description ?? "").slice(0, 200), l: r.language, s: r.stargazers_count, f: r.forks_count, i: r.open_issues_count, p: (r.pushed_at ?? "").slice(0, 10), fork: r.fork, archived: r.archived, t: (r.topics ?? []).slice(0, 4) })),
        fetched: new Date().toISOString(),
      };
      return Response.json(body, { headers: { "cache-control": "public, max-age=1800" } });
    } catch { return Response.json({ error: "GitHub unavailable" }, { status: 502 }); }
  } } },
});
