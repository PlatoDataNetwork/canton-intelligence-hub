import { githubOwners } from "./github-policy";

export type GithubAccount = { login: string; projectIds: string[]; developer: boolean };

/** Use verified contributor logins, not commit display names or e-mail addresses. */
export function mergeGithubContributors(rows: { full_name: string; contributors: unknown }[]): GithubAccount[] {
  const map = new Map<string, GithubAccount>(githubOwners().map((owner) => [owner.login, { ...owner, developer: false }]));
  for (const row of rows) {
    const projectIds = map.get(row.full_name.split("/")[0]?.toLowerCase() ?? "")?.projectIds ?? [];
    if (!Array.isArray(row.contributors)) continue;
    for (const value of row.contributors) {
      if (!value || typeof value !== "object") continue;
      const contributor = value as { login?: unknown };
      if (typeof contributor.login !== "string" || !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(contributor.login)) continue;
      const login = contributor.login.toLowerCase(), old = map.get(login);
      map.set(login, { login, projectIds: [...new Set([...(old?.projectIds ?? []), ...projectIds])], developer: old?.developer ?? true });
    }
  }
  return [...map.values()];
}

let cache: { accounts: GithubAccount[]; at: number } | null = null;
export async function readGithubAccounts(): Promise<GithubAccount[]> {
  if (cache && Date.now() - cache.at < 15 * 60_000) return cache.accounts;
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const rows: { full_name: string; contributors: unknown }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("github_repo_snapshots").select("full_name, contributors:payload->contributors").order("full_name").range(offset, offset + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const accounts = mergeGithubContributors(rows);
  cache = { accounts, at: Date.now() };
  return accounts;
}